//! HTTP client for the upstream `s3-rust` gateway.
//!
//! Exchanges AK/SK for a JWT on first use, caches it in-memory until the
//! caller observes a 401 and explicitly re-authenticates. See
//! `/Users/anubis/404net/feimai/s3-rust/README.md` for the gateway API.

use std::sync::Arc;

use once_cell::sync::OnceCell;
use reqwest::header::{HeaderMap, HeaderValue, AUTHORIZATION};
use reqwest::{Client, StatusCode};
use serde::Deserialize;
use summer::component;
use summer::extractor::Config;
use tokio::sync::Mutex;

use crate::config_models::OssConfig;
use crate::{AppError, AppResult};

#[derive(Clone)]
pub struct OssClient {
    inner: Arc<Inner>,
}

struct Inner {
    http: Client,
    cfg: OssConfig,
    /// Cached JWT, populated on first auth and refreshed on 401.
    token: Mutex<Option<String>>,
    enabled: OnceCell<bool>,
}

#[derive(Debug, Deserialize)]
struct TokenResponse {
    access_token: String,
}

#[component]
fn oss_client(Config(cfg): Config<OssConfig>) -> OssClient {
    let enabled_cell = OnceCell::new();
    let is_enabled = !cfg.access_key.is_empty() && !cfg.secret_key.is_empty();
    let _ = enabled_cell.set(is_enabled);
    if !is_enabled {
        tracing::warn!(
            "OSS gateway disabled (access_key/secret_key empty); calls to OssClient will return 403"
        );
    } else {
        tracing::info!(gateway = %cfg.gateway_url, "OSS client configured");
    }

    OssClient {
        inner: Arc::new(Inner {
            http: Client::builder()
                .pool_max_idle_per_host(8)
                .build()
                .expect("build reqwest client"),
            cfg,
            token: Mutex::new(None),
            enabled: enabled_cell,
        }),
    }
}

impl OssClient {
    pub fn is_enabled(&self) -> bool {
        *self.inner.enabled.get().unwrap_or(&false)
    }

    pub fn gateway_url(&self) -> &str {
        &self.inner.cfg.gateway_url
    }

    async fn ensure_token(&self) -> AppResult<String> {
        if !self.is_enabled() {
            return Err(AppError::Forbidden("OSS gateway not configured".into()));
        }
        let mut guard = self.inner.token.lock().await;
        if let Some(t) = guard.as_ref() {
            return Ok(t.clone());
        }

        let body = serde_json::json!({
            "access_key": self.inner.cfg.access_key,
            "secret_key": self.inner.cfg.secret_key,
        });
        let resp = self
            .inner
            .http
            .post(format!("{}/api/v1/auth/token", self.inner.cfg.gateway_url))
            .json(&body)
            .send()
            .await?;

        if !resp.status().is_success() {
            let status = resp.status();
            let detail = resp.text().await.unwrap_or_default();
            return Err(AppError::Internal(anyhow::anyhow!(
                "OSS auth failed: {status} {detail}"
            )));
        }

        let token: TokenResponse = resp.json().await?;
        *guard = Some(token.access_token.clone());
        Ok(token.access_token)
    }

    async fn invalidate_token(&self) {
        let mut guard = self.inner.token.lock().await;
        *guard = None;
    }

    async fn auth_headers(&self) -> AppResult<HeaderMap> {
        let token = self.ensure_token().await?;
        let mut headers = HeaderMap::new();
        headers.insert(
            AUTHORIZATION,
            HeaderValue::from_str(&format!("Bearer {token}"))
                .map_err(|e| AppError::Internal(e.into()))?,
        );
        Ok(headers)
    }

    /// PUT bytes to `bucket/key`. Returns the object key on success.
    pub async fn upload(&self, bucket: &str, key: &str, bytes: Vec<u8>) -> AppResult<String> {
        let url = format!(
            "{}/api/v1/buckets/{bucket}/objects/{key}",
            self.inner.cfg.gateway_url
        );
        let resp = self
            .inner
            .http
            .put(&url)
            .headers(self.auth_headers().await?)
            .body(bytes)
            .send()
            .await?;
        if resp.status() == StatusCode::UNAUTHORIZED {
            self.invalidate_token().await;
            return Err(AppError::Unauthorized("OSS token expired".into()));
        }
        if !resp.status().is_success() {
            let status = resp.status();
            let detail = resp.text().await.unwrap_or_default();
            return Err(AppError::Internal(anyhow::anyhow!(
                "OSS upload failed: {status} {detail}"
            )));
        }
        Ok(key.to_string())
    }

    /// Returns a presigned download URL for `bucket/key`, valid for the
    /// gateway-default duration.
    pub async fn presign_download(&self, bucket: &str, key: &str) -> AppResult<String> {
        let url = format!(
            "{}/api/v1/presign/download/{bucket}/{key}",
            self.inner.cfg.gateway_url
        );
        let resp = self
            .inner
            .http
            .post(&url)
            .headers(self.auth_headers().await?)
            .send()
            .await?;
        if !resp.status().is_success() {
            let status = resp.status();
            let detail = resp.text().await.unwrap_or_default();
            return Err(AppError::Internal(anyhow::anyhow!(
                "OSS presign failed: {status} {detail}"
            )));
        }
        #[derive(Deserialize)]
        struct PresignResponse {
            url: String,
        }
        let resp: PresignResponse = resp.json().await?;
        Ok(resp.url)
    }

    /// Delete an object.
    pub async fn delete(&self, bucket: &str, key: &str) -> AppResult<()> {
        let url = format!(
            "{}/api/v1/buckets/{bucket}/objects/{key}",
            self.inner.cfg.gateway_url
        );
        let resp = self
            .inner
            .http
            .delete(&url)
            .headers(self.auth_headers().await?)
            .send()
            .await?;
        if !resp.status().is_success() {
            let status = resp.status();
            let detail = resp.text().await.unwrap_or_default();
            return Err(AppError::Internal(anyhow::anyhow!(
                "OSS delete failed: {status} {detail}"
            )));
        }
        Ok(())
    }
}

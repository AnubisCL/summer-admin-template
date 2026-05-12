//! Meilisearch client component.

use std::sync::Arc;

use summer::component;
use summer::extractor::Config;

use crate::config_models::MeilisearchConfig;

pub type MeilisearchClient = Arc<meilisearch_sdk::client::Client>;

#[component]
fn meilisearch_client(Config(cfg): Config<MeilisearchConfig>) -> MeilisearchClient {
    let api_key = if cfg.api_key.is_empty() {
        None
    } else {
        Some(cfg.api_key.as_str())
    };
    let client = meilisearch_sdk::client::Client::new(cfg.url.clone(), api_key)
        .expect("invalid meilisearch endpoint");
    tracing::info!(endpoint = %cfg.url, "Meilisearch client configured");
    Arc::new(client)
}

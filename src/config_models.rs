//! Configurable structs bound to TOML sections under `[admin]`, `[oss]`,
//! `[meilisearch]`, `[rocketmq]`. Each maps to a config section via the
//! `#[config_prefix = "..."]` attribute and is consumable from any
//! `#[component]` factory via `Config<T>` extractor.

use schemars::JsonSchema;
use serde::Deserialize;
use summer::config::Configurable;

#[derive(Clone, Debug, Configurable, Deserialize, JsonSchema)]
#[config_prefix = "admin"]
pub struct AdminConfig {
    pub username: String,
    pub password: String,
    #[serde(default = "default_admin_display_name")]
    pub display_name: String,
}

fn default_admin_display_name() -> String {
    "管理员".to_string()
}

#[derive(Clone, Debug, Configurable, Deserialize, JsonSchema)]
#[config_prefix = "oss"]
pub struct OssConfig {
    /// Base URL of the s3-rust gateway, e.g. `http://localhost:8001`.
    pub gateway_url: String,
    pub access_key: String,
    pub secret_key: String,
    #[serde(default)]
    pub system_name: String,
}

#[derive(Clone, Debug, Configurable, Deserialize, JsonSchema)]
#[config_prefix = "meilisearch"]
pub struct MeilisearchConfig {
    pub url: String,
    #[serde(default)]
    pub api_key: String,
}

#[derive(Clone, Debug, Configurable, Deserialize, JsonSchema)]
#[config_prefix = "rocketmq"]
pub struct RocketMqConfig {
    pub proxy_url: String,
    #[serde(default)]
    pub name_server: String,
    pub producer_group: String,
    pub consumer_group: String,
    pub example_topic: String,
    #[serde(default = "default_allow_offline")]
    pub allow_offline: bool,
}

fn default_allow_offline() -> bool {
    true
}

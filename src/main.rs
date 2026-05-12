//! summer-admin-template entry point.
//!
//! Wires summer-rs plugins (web, sea-orm, sa-token), registers handlers via
//! `#[auto_config(WebConfigurator)]`, and uses `#[component]` factories
//! from `services::auth_service` and `components::*` to lazily initialise
//! migrations, admin bootstrap, OSS / Meilisearch / RocketMQ clients.

mod components;
mod config_models;
mod dto;
mod entities;
mod error;
mod handlers;
mod sa_token_config;
mod services;

pub use error::{AppError, AppResult};

use summer::{auto_config, App};
use summer_sa_token::{SaTokenAuthConfigurator, SaTokenPlugin};
use summer_sea_orm::SeaOrmPlugin;
use summer_web::{WebConfigurator, WebPlugin};

#[auto_config(WebConfigurator)]
#[tokio::main]
async fn main() {
    App::new()
        .add_plugin(SeaOrmPlugin)
        .add_plugin(SaTokenPlugin)
        .add_plugin(WebPlugin)
        .sa_token_configure(sa_token_config::SaTokenConfig)
        .run()
        .await
}

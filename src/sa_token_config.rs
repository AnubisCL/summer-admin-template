//! Sa-Token configuration: path-based authentication rules.
//!
//! All `/api/**` routes require login by default. `/api/auth/login` and
//! `/api/health` are publicly accessible.
//!
//! Storage backend: we keep sa-token's default in-memory storage for the
//! skeleton. To switch to a SeaORM-backed table later, implement a
//! `SaStorage` adapter and override `configure_storage` (see
//! `summer-rs/examples/sa-token-example/src/sea_orm_storage.rs`).

use summer::app::AppBuilder;
use summer_sa_token::{PathAuthBuilder, SaStorage, SaTokenConfigurator};
use std::sync::Arc;

pub struct SaTokenConfig;

impl SaTokenConfigurator for SaTokenConfig {
    fn configure_path_auth(&self, auth: PathAuthBuilder) -> PathAuthBuilder {
        auth.include("/api/**")
            // Public routes
            .exclude("/api/health")
            .exclude("/api/auth/login")
    }

    fn configure_storage(&self, _app: &AppBuilder) -> Option<Arc<dyn SaStorage>> {
        // None ⇒ default in-memory storage (cleared on restart).
        None
    }
}

//! Authentication service: bcrypt password verification, sa-token login,
//! and admin bootstrap.
//!
//! Phase A registers an empty service with a `DbConn` injected so the
//! framework wiring is exercised. Phase B fleshes out `login`, `logout`,
//! `fetch_user_info`, and `bootstrap_admin`.

use chrono::Utc;
use sea_orm::{
    ActiveModelTrait, ColumnTrait, EntityTrait, PaginatorTrait, QueryFilter, Set, TransactionTrait,
};
use summer::component;
use summer::extractor::{Component, Config};
use summer::plugin::service::Service;
use summer_sa_token::StpUtil;
use summer_sea_orm::DbConn;

use crate::config_models::AdminConfig;
use crate::dto::auth::{LoginRequest, LoginResponse, UserInfo};
use crate::entities::user::{ActiveModel as UserActiveModel, Column as UserColumn, Entity as UserEntity};
use crate::services::crypto;
use crate::{AppError, AppResult};

#[derive(Clone, Service)]
pub struct AuthService {
    #[inject(component)]
    db: DbConn,
}

impl AuthService {
    pub async fn login(&self, req: LoginRequest) -> AppResult<LoginResponse> {
        if req.username.trim().is_empty() || req.password.is_empty() {
            return Err(AppError::BadRequest("用户名和密码不能为空".into()));
        }

        let user = UserEntity::find()
            .filter(UserColumn::Username.eq(req.username.clone()))
            .one(&self.db)
            .await?
            .ok_or_else(|| AppError::Unauthorized("用户名或密码错误".into()))?;

        if user.status != "active" {
            return Err(AppError::Forbidden("账号已停用".into()));
        }

        if !crypto::verify_password(&req.password, &user.password_hash)? {
            return Err(AppError::Unauthorized("用户名或密码错误".into()));
        }

        let user_id = user.id.to_string();

        let token = StpUtil::login(&user_id)
            .await
            .map_err(|e| AppError::Internal(anyhow::anyhow!("sa-token login: {e}")))?;

        // Refresh roles/permissions on every login so changes take effect immediately.
        StpUtil::set_roles(&user_id, user.roles.clone())
            .await
            .map_err(|e| AppError::Internal(anyhow::anyhow!("sa-token set_roles: {e}")))?;
        StpUtil::set_permissions(&user_id, user.permissions.clone())
            .await
            .map_err(|e| AppError::Internal(anyhow::anyhow!("sa-token set_permissions: {e}")))?;

        Ok(LoginResponse {
            token: token.as_str().to_string(),
            user: UserInfo::from(user),
        })
    }

    pub async fn logout(&self, user_id: &str) -> AppResult<()> {
        StpUtil::logout_by_login_id(user_id)
            .await
            .map_err(|e| AppError::Internal(anyhow::anyhow!("sa-token logout: {e}")))?;
        Ok(())
    }

    pub async fn fetch_user_info(&self, user_id: &str) -> AppResult<UserInfo> {
        let id: i64 = user_id
            .parse()
            .map_err(|_| AppError::BadRequest("非法的用户 ID".into()))?;
        let user = UserEntity::find_by_id(id)
            .one(&self.db)
            .await?
            .ok_or_else(|| AppError::NotFound("用户不存在".into()))?;
        Ok(UserInfo::from(user))
    }
}

/// Lazy bootstrap marker: on first construction it spawns an async task
/// that runs migrations, then inserts the admin user from `[admin]` config
/// if `users` table is empty. Idempotent.
#[derive(Clone)]
pub struct AdminBootstrap;

#[component]
fn admin_bootstrap(
    Component(db): Component<DbConn>,
    Config(cfg): Config<AdminConfig>,
) -> AdminBootstrap {
    tokio::spawn(async move {
        if let Err(err) = run_migrations(&db).await {
            tracing::error!(?err, "database migrations failed");
            return;
        }
        if let Err(err) = bootstrap_admin(&db, &cfg).await {
            tracing::error!(?err, "admin bootstrap failed");
        }
    });
    AdminBootstrap
}

async fn run_migrations(db: &DbConn) -> AppResult<()> {
    use migration::MigratorTrait;
    migration::Migrator::up(db, None)
        .await
        .map_err(|e| AppError::Internal(anyhow::anyhow!("migration: {e}")))?;
    tracing::info!("database migrations applied");
    Ok(())
}

async fn bootstrap_admin(db: &DbConn, cfg: &AdminConfig) -> AppResult<()> {
    let txn = db.begin().await?;
    let count = UserEntity::find().count(&txn).await?;
    if count > 0 {
        tracing::info!(
            existing = count,
            "users table already populated; skip admin bootstrap"
        );
        return Ok(());
    }

    let hash = crypto::hash_password(&cfg.password)?;
    let now = Utc::now();
    let active = UserActiveModel {
        username: Set(cfg.username.clone()),
        password_hash: Set(hash),
        display_name: Set(cfg.display_name.clone()),
        email: Set(None),
        roles: Set(vec!["admin".to_string()]),
        permissions: Set(vec!["*".to_string()]),
        status: Set("active".to_string()),
        created_at: Set(now),
        updated_at: Set(now),
        ..Default::default()
    };
    active.insert(&txn).await?;
    txn.commit().await?;
    tracing::info!(username = %cfg.username, "bootstrap admin user created");
    Ok(())
}

//! Auth handlers — login / logout / me / ping.

use serde_json::json;
use summer_sa_token::LoginIdExtractor;
use summer_web::axum::Json;
use summer_web::extractor::Component;
use summer_web::{get, post};

use crate::dto::auth::{LoginRequest, LoginResponse, MessageResponse, UserInfo};
use crate::services::auth_service::AuthService;
use crate::AppResult;

/// POST /api/auth/login — public. Verifies credentials and calls
/// `StpUtil::login` to mint a JWT.
#[post("/auth/login")]
pub async fn login(
    Component(svc): Component<AuthService>,
    Json(req): Json<LoginRequest>,
) -> AppResult<Json<LoginResponse>> {
    let resp = svc.login(req).await?;
    Ok(Json(resp))
}

/// POST /api/auth/logout — invalidate current session.
#[post("/auth/logout")]
pub async fn logout(
    Component(svc): Component<AuthService>,
    LoginIdExtractor(user_id): LoginIdExtractor,
) -> AppResult<Json<MessageResponse>> {
    svc.logout(&user_id).await?;
    Ok(Json(MessageResponse {
        message: "登出成功".into(),
    }))
}

/// GET /api/auth/me — current user profile.
#[get("/auth/me")]
pub async fn me(
    Component(svc): Component<AuthService>,
    LoginIdExtractor(user_id): LoginIdExtractor,
) -> AppResult<Json<UserInfo>> {
    let info = svc.fetch_user_info(&user_id).await?;
    Ok(Json(info))
}

/// GET /api/auth/ping — sanity check for protected routes (requires login).
#[get("/auth/ping")]
pub async fn ping(LoginIdExtractor(user_id): LoginIdExtractor) -> Json<serde_json::Value> {
    Json(json!({ "user_id": user_id, "status": "authenticated" }))
}

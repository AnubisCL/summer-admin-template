use serde_json::json;
use summer_web::axum::Json;
use summer_web::get;

/// GET /api/health — public liveness probe.
#[get("/health")]
pub async fn health() -> Json<serde_json::Value> {
    Json(json!({
        "status": "ok",
        "service": "summer-admin-template",
        "version": env!("CARGO_PKG_VERSION"),
    }))
}

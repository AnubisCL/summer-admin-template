//! Smoke test that calls `/api/health` against a running server.
//!
//! Marked `#[ignore]` because it requires the binary to be running
//! locally. Invoke with `cargo test -- --ignored`.

#[tokio::test]
#[ignore]
async fn health_endpoint_is_publicly_accessible() {
    let url = std::env::var("APP_BASE_URL")
        .unwrap_or_else(|_| "http://localhost:8000".to_string());
    let resp = reqwest::get(format!("{url}/api/health"))
        .await
        .expect("GET /api/health");
    assert!(resp.status().is_success(), "health endpoint returned {}", resp.status());

    let body: serde_json::Value = resp.json().await.expect("json body");
    assert_eq!(body.get("status").and_then(|v| v.as_str()), Some("ok"));
    assert_eq!(
        body.get("service").and_then(|v| v.as_str()),
        Some("summer-admin-template"),
    );
}

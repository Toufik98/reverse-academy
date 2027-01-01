use axum::{extract::State, Json};
use serde::Serialize;
use std::sync::Arc;
use utoipa::ToSchema;

use crate::AppState;

#[derive(Serialize, ToSchema)]
pub struct HealthResponse {
    pub status: String,
    pub db: DbHealth,
    pub version: String,
}

#[derive(Serialize, ToSchema)]
pub struct DbHealth {
    pub healthy: bool,
    pub latency_ms: u64,
}

/// GET /api/v1/health — Service + DB status
#[utoipa::path(
    get,
    path = "/api/v1/health",
    tag = "health",
    responses(
        (status = 200, description = "Service health status", body = HealthResponse)
    )
)]
pub async fn health_check(State(state): State<Arc<AppState>>) -> Json<HealthResponse> {
    let start = std::time::Instant::now();
    let conn = state.db.connect().unwrap();
    let db_healthy = conn.query("SELECT 1", ()).await.is_ok();
    let latency = start.elapsed().as_millis() as u64;

    Json(HealthResponse {
        status: if db_healthy {
            "healthy".into()
        } else {
            "degraded".into()
        },
        db: DbHealth {
            healthy: db_healthy,
            latency_ms: latency,
        },
        version: env!("CARGO_PKG_VERSION").to_string(),
    })
}

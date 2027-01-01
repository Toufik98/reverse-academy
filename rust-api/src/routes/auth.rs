use axum::{extract::State, Json};
use serde::{Deserialize, Serialize};
use std::sync::Arc;
use utoipa::ToSchema;

use crate::{error::AppError, AppState};

#[derive(Deserialize, ToSchema)]
pub struct VerifyRequest {
    pub session_token: String,
}

#[derive(Serialize, ToSchema)]
pub struct VerifyResponse {
    pub valid: bool,
    pub user_id: Option<String>,
}

/// POST /api/v1/auth/verify — Verify session token
#[utoipa::path(
    post,
    path = "/api/v1/auth/verify",
    tag = "auth",
    request_body = VerifyRequest,
    responses(
        (status = 200, description = "Session verification result", body = VerifyResponse)
    )
)]
pub async fn verify_session(
    State(state): State<Arc<AppState>>,
    Json(req): Json<VerifyRequest>,
) -> Result<Json<VerifyResponse>, AppError> {
    let conn = state
        .db
        .connect()
        .map_err(|e| AppError::Internal(e.to_string()))?;

    let mut rows = conn
        .query(
            "SELECT user_id FROM sessions WHERE id = ?1 AND expires_at > datetime('now')",
            [req.session_token.as_str()],
        )
        .await?;

    if let Some(row) = rows.next().await? {
        let user_id: String = row.get(0)?;
        Ok(Json(VerifyResponse {
            valid: true,
            user_id: Some(user_id),
        }))
    } else {
        Ok(Json(VerifyResponse {
            valid: false,
            user_id: None,
        }))
    }
}

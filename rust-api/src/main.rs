use axum::{
    extract::{MatchedPath, Request},
    routing::{delete, get, post, put},
    Router,
};
use std::sync::Arc;
use tower_http::cors::CorsLayer;
use tower_http::trace::TraceLayer;
use tracing_subscriber::{layer::SubscriberExt, util::SubscriberInitExt};
use utoipa::OpenApi;
use utoipa_swagger_ui::SwaggerUi;

mod config;
mod error;
mod middleware;
mod migrations;
mod models;
mod routes;
mod services;
#[cfg(test)]
mod tests;

use config::AppConfig;

#[derive(OpenApi)]
#[openapi(
    info(
        title = "Reverse Academy API",
        version = "0.1.0",
        description = "Backend API for Reverse Academy — a reverse-engineering pedagogy platform",
    ),
    paths(
        routes::health::health_check,
        routes::auth::verify_session,
        routes::progress::get_all_progress,
        routes::progress::get_path_progress,
        routes::progress::submit_step,
        routes::progress::update_step,
        routes::achievements::list_all,
        routes::achievements::user_achievements,
        routes::achievements::check_achievements,
        routes::users::get_preferences,
        routes::users::update_preferences,
        routes::users::export_data,
        routes::users::delete_user,
        routes::analytics::create_event,
        routes::analytics::user_summary,
        routes::paths::list_paths,
        routes::paths::get_path,
        routes::admin::admin_stats,
        routes::admin::create_path,
        routes::admin::update_path,
        routes::admin::delete_path,
        routes::admin::create_step,
        routes::admin::update_step,
        routes::admin::delete_step,
        routes::admin::reorder_steps,
        routes::admin::import_path,
        routes::admin::export_path,
    ),
    components(schemas(
        // health
        routes::health::HealthResponse,
        routes::health::DbHealth,
        // auth
        routes::auth::VerifyRequest,
        routes::auth::VerifyResponse,
        // progress
        routes::progress::ProgressEntry,
        routes::progress::SubmitStepRequest,
        routes::progress::UpdateStepRequest,
        routes::progress::SubmitResponse,
        // achievements
        routes::achievements::AchievementEntry,
        routes::achievements::UserAchievementEntry,
        routes::achievements::CheckResult,
        // users
        routes::users::UserPreferences,
        routes::users::UpdatePreferencesRequest,
        routes::users::UserExport,
        routes::users::MessageResponse,
        // analytics
        routes::analytics::CreateAnalyticsEvent,
        routes::analytics::AnalyticsEvent,
        routes::analytics::UserAnalyticsSummary,
        routes::analytics::EventTypeCount,
        // paths
        routes::paths::PathEntry,
        routes::paths::StepEntry,
        routes::paths::PathWithSteps,
        // admin
        routes::admin::CreatePathRequest,
        routes::admin::UpdatePathRequest,
        routes::admin::CreateStepRequest,
        routes::admin::UpdateStepRequest,
        routes::admin::ReorderRequest,
        routes::admin::ImportPathRequest,
        routes::admin::ImportStepRequest,
        routes::admin::AdminStatsResponse,
        routes::admin::DomainCount,
        routes::admin::DifficultyCount,
        routes::admin::AdminMessage,
    )),
    tags(
        (name = "health", description = "Service health checks"),
        (name = "auth", description = "Authentication endpoints"),
        (name = "progress", description = "Learning progress tracking"),
        (name = "achievements", description = "Gamification achievements"),
        (name = "users", description = "User preferences and account"),
        (name = "analytics", description = "Event analytics"),
        (name = "paths", description = "Learning paths and steps"),
        (name = "admin", description = "Admin management (paths, steps, import/export)"),
    )
)]
struct ApiDoc;

/// Shared application state accessible from all handlers.
#[derive(Clone)]
pub struct AppState {
    pub config: AppConfig,
    pub db: Arc<libsql::Database>,
}

#[tokio::main]
async fn main() {
    // Initialize tracing
    tracing_subscriber::registry()
        .with(
            tracing_subscriber::EnvFilter::try_from_default_env()
                .unwrap_or_else(|_| "reverse_academy_api=info,tower_http=info".into()),
        )
        .with(tracing_subscriber::fmt::layer().json())
        .init();

    dotenvy::dotenv().ok();

    let config = AppConfig::from_env();

    // Initialize Sentry if DSN is configured
    let _sentry_guard = std::env::var("SENTRY_DSN").ok().map(|dsn| {
        sentry::init((
            dsn,
            sentry::ClientOptions {
                release: sentry::release_name!(),
                traces_sample_rate: if config.environment == "production" {
                    0.1
                } else {
                    1.0
                },
                ..Default::default()
            },
        ))
    });
    let bind_addr = format!("0.0.0.0:{}", config.port);

    // Initialize Turso/libSQL database
    let db = if config.turso_url.starts_with("file:") {
        let path = &config.turso_url[5..];
        tracing::info!("Opening local database at: {}", path);
        libsql::Builder::new_local(path)
            .build()
            .await
            .expect("Failed to open local database")
    } else {
        libsql::Builder::new_remote(config.turso_url.clone(), config.turso_auth_token.clone())
            .build()
            .await
            .expect("Failed to connect to Turso")
    };

    // Run migrations
    migrations::run(&db)
        .await
        .expect("Database migration failed");

    if config.is_development() {
        tracing::warn!("Development: account, admin and documentation routes are served");
        for (name, value) in [
            ("JWT_SECRET", &config.jwt_secret),
            ("ADMIN_TOKEN", &config.admin_token),
        ] {
            if value.is_empty() {
                tracing::warn!("{name} is not set: the routes that need it refuse every request");
            }
        }
    } else {
        tracing::info!("Only the public routes are served");
    }
    tracing::info!("This API sends no e-mail: RESEND_API_KEY and EMAIL_FROM are not read");

    let state = AppState {
        config: config.clone(),
        db: Arc::new(db),
    };

    let shared_state = Arc::new(state);

    let app = app(shared_state);

    tracing::info!("Reverse Academy API listening on {}", bind_addr);

    let listener = tokio::net::TcpListener::bind(&bind_addr)
        .await
        .expect("Failed to bind");

    axum::serve(listener, app).await.expect("Server error");
}

/// The public routes and, in development only, the private ones.
fn app(state: Arc<AppState>) -> Router {
    let mut router = Router::new()
        .route("/api/v1/paths", get(routes::paths::list_paths))
        .route("/api/v1/paths/:slug", get(routes::paths::get_path))
        .route("/api/v1/achievements", get(routes::achievements::list_all));
    if state.config.is_development() {
        router = router
            .merge(SwaggerUi::new("/swagger-ui").url("/api-docs/openapi.json", ApiDoc::openapi()))
            .nest("/api/v1/auth", auth_routes())
            .nest("/api/v1/admin", admin_routes(&state))
            .nest("/api/v1", learner_routes(&state));
    }

    router
        .layer(axum::middleware::from_fn(
            middleware::rate_limit::rate_limit_general,
        ))
        // After the limit, so outside it: a busy minute must not make the container unhealthy.
        .route("/api/v1/health", get(routes::health::health_check))
        // The route, never the address asked for: it can hold a token or an account.
        .layer(
            TraceLayer::new_for_http().make_span_with(|request: &Request| {
                let route = request
                    .extensions()
                    .get::<MatchedPath>()
                    .map_or("none", MatchedPath::as_str);
                tracing::info_span!("request", method = %request.method(), route)
            }),
        )
        .layer(
            CorsLayer::new()
                .allow_origin([
                    state
                        .config
                        .frontend_url
                        .parse()
                        .expect("Invalid FRONTEND_URL"),
                    "http://localhost:5173".parse().unwrap(),
                    "http://localhost:3000".parse().unwrap(),
                ])
                .allow_methods([
                    axum::http::Method::GET,
                    axum::http::Method::POST,
                    axum::http::Method::PATCH,
                    axum::http::Method::DELETE,
                ])
                .allow_headers([
                    axum::http::header::CONTENT_TYPE,
                    axum::http::header::AUTHORIZATION,
                ])
                .allow_credentials(true),
        )
        .with_state(state)
}

/// Rate limited: 5/min/IP.
fn auth_routes() -> Router<Arc<AppState>> {
    Router::new()
        .route("/verify", post(routes::auth::verify_session))
        .layer(axum::middleware::from_fn(
            middleware::rate_limit::rate_limit_auth,
        ))
}

/// Routes about one learner. `require_learner` covers all of them: a token is needed, and a
/// `:user_id` in the path must be the one of the token.
fn learner_routes(state: &Arc<AppState>) -> Router<Arc<AppState>> {
    Router::new()
        .route(
            "/progress/:user_id",
            get(routes::progress::get_all_progress),
        )
        .route(
            "/progress/:user_id/path/:path_id",
            get(routes::progress::get_path_progress),
        )
        .route(
            "/progress/:user_id/step/:step_id",
            post(routes::progress::submit_step).patch(routes::progress::update_step),
        )
        .route(
            "/achievements/:user_id",
            get(routes::achievements::user_achievements),
        )
        .route(
            "/achievements/:user_id/check",
            post(routes::achievements::check_achievements),
        )
        .route(
            "/users/:user_id/preferences",
            get(routes::users::get_preferences).patch(routes::users::update_preferences),
        )
        .route("/users/:user_id/export", post(routes::users::export_data))
        .route("/users/:user_id", delete(routes::users::delete_user))
        .route("/analytics/event", post(routes::analytics::create_event))
        .route(
            "/analytics/:user_id/summary",
            get(routes::analytics::user_summary),
        )
        .route_layer(axum::middleware::from_fn_with_state(
            state.clone(),
            middleware::auth::require_learner,
        ))
}

/// `require_admin` covers all of them.
fn admin_routes(state: &Arc<AppState>) -> Router<Arc<AppState>> {
    Router::new()
        .route("/stats", get(routes::admin::admin_stats))
        .route("/paths", post(routes::admin::create_path))
        .route(
            "/paths/:id",
            put(routes::admin::update_path).delete(routes::admin::delete_path),
        )
        .route("/paths/:path_id/steps", post(routes::admin::create_step))
        .route(
            "/paths/:path_id/steps/:step_id",
            put(routes::admin::update_step).delete(routes::admin::delete_step),
        )
        .route(
            "/paths/:path_id/steps/reorder",
            post(routes::admin::reorder_steps),
        )
        .route("/import", post(routes::admin::import_path))
        .route("/paths/:id/export", get(routes::admin::export_path))
        .route_layer(axum::middleware::from_fn_with_state(
            state.clone(),
            middleware::auth::require_admin,
        ))
}

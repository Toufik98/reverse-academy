//! The routes as a caller sees them, on a database file with two fictitious learners.

use axum::{
    body::Body,
    http::{Method, Request, StatusCode},
    Router,
};
use http_body_util::BodyExt;
use serde_json::{json, Value};
use std::{
    io::Write,
    sync::{Arc, Mutex, Once},
};
use tower::ServiceExt;

use crate::{app, config::AppConfig, middleware::auth::issue_token, migrations, AppState};

const JWT_SECRET: &str = "secret-of-the-tests";
const ADMIN_TOKEN: &str = "admin-token-of-the-tests";

const LEARNERS: &str = "
    INSERT INTO users (id, email, username) VALUES
        ('alice', 'alice@example.org', 'alice'), ('bob', 'bob@example.org', 'bob');
    INSERT INTO sessions (id, user_id, expires_at) VALUES
        ('session-of-alice', 'alice', datetime('now', '+1 day'));
    INSERT INTO learning_paths (id, slug, title, domain, mode, difficulty)
        VALUES ('p', 'a-path', 't', 'd', 'fix-broken', 'beginner');
    INSERT INTO steps (id, path_id, order_index, title, step_type, xp_reward) VALUES
        ('s', 'p', 1, 't', 'quiz', 10), ('s2', 'p', 2, 't', 'quiz', 10);
    INSERT INTO user_progress (id, user_id, path_id, step_id, status, attempts, updated_at)
        VALUES ('g', 'alice', 'p', 's', 'in_progress', 1, '2020-01-01 00:00:00');
    INSERT INTO user_preferences (user_id, theme) VALUES ('alice', 'light');";

/// Every route about one learner, with a body it accepts.
fn learner_routes(user: &str) -> Vec<(Method, String, Value)> {
    vec![
        (Method::GET, format!("/api/v1/progress/{user}"), Value::Null),
        (
            Method::GET,
            format!("/api/v1/progress/{user}/path/p"),
            Value::Null,
        ),
        (
            Method::POST,
            format!("/api/v1/progress/{user}/step/s"),
            json!({ "path_id": "p" }),
        ),
        (
            Method::PATCH,
            format!("/api/v1/progress/{user}/step/s"),
            json!({ "attempts": 9 }),
        ),
        (
            Method::GET,
            format!("/api/v1/achievements/{user}"),
            Value::Null,
        ),
        (
            Method::POST,
            format!("/api/v1/achievements/{user}/check"),
            Value::Null,
        ),
        (
            Method::GET,
            format!("/api/v1/users/{user}/preferences"),
            Value::Null,
        ),
        (
            Method::PATCH,
            format!("/api/v1/users/{user}/preferences"),
            json!({ "theme": "dark" }),
        ),
        (
            Method::POST,
            format!("/api/v1/users/{user}/export"),
            Value::Null,
        ),
        (
            Method::GET,
            format!("/api/v1/analytics/{user}/summary"),
            Value::Null,
        ),
        (
            Method::POST,
            "/api/v1/analytics/event".into(),
            json!({ "event_type": "seen", "user_id": user }),
        ),
        // Last: it closes the account.
        (Method::DELETE, format!("/api/v1/users/{user}"), Value::Null),
    ]
}

fn admin_routes() -> Vec<(Method, &'static str, Value)> {
    let path = json!({ "slug": "n", "title": "t", "domain": "d", "mode": "fix-broken",
        "difficulty": "beginner", "description": "", "estimatedMinutes": 1, "xpReward": 1, "steps": [] });
    let step = json!({ "id": "n", "title": "t", "stepType": "quiz", "type": "quiz",
        "orderIndex": 9, "order": 9, "xpReward": 1, "content": {} });
    vec![
        (Method::GET, "/api/v1/admin/stats", Value::Null),
        (Method::GET, "/api/v1/admin/paths/p/export", Value::Null),
        (Method::POST, "/api/v1/admin/paths", path.clone()),
        (Method::PUT, "/api/v1/admin/paths/p", path.clone()),
        (Method::DELETE, "/api/v1/admin/paths/p", Value::Null),
        (Method::POST, "/api/v1/admin/paths/p/steps", step.clone()),
        (Method::PUT, "/api/v1/admin/paths/p/steps/s", step),
        (Method::DELETE, "/api/v1/admin/paths/p/steps/s", Value::Null),
        (
            Method::POST,
            "/api/v1/admin/paths/p/steps/reorder",
            json!({ "stepIds": ["s"] }),
        ),
        (Method::POST, "/api/v1/admin/import", path),
    ]
}

struct Api {
    _dir: tempfile::TempDir,
    db: Arc<libsql::Database>,
    router: Router,
    client: String,
}

impl Api {
    async fn start(vars: &[(&str, &str)]) -> Self {
        keep_journal();
        let dir = tempfile::tempdir().unwrap();
        let db = libsql::Builder::new_local(dir.path().join("t.db"))
            .build()
            .await
            .unwrap();
        migrations::run(&db).await.unwrap();
        db.connect().unwrap().execute_batch(LEARNERS).await.unwrap();
        let db = Arc::new(db);
        let config = AppConfig::from_vars(|name| {
            vars.iter()
                .find(|(key, _)| *key == name)
                .map(|(_, value)| value.to_string())
        });
        Self {
            _dir: dir,
            router: app(Arc::new(AppState {
                config,
                db: db.clone(),
            })),
            db,
            // The rate limits are shared by the process: one client per test.
            client: uuid::Uuid::now_v7().to_string(),
        }
    }

    async fn development() -> Self {
        Self::start(&[
            ("ENVIRONMENT", "development"),
            ("JWT_SECRET", JWT_SECRET),
            ("ADMIN_TOKEN", ADMIN_TOKEN),
        ])
        .await
    }

    async fn call(
        &self,
        method: &Method,
        uri: &str,
        token: Option<&str>,
        body: &Value,
    ) -> (StatusCode, Value) {
        let mut request = Request::builder()
            .method(method)
            .uri(uri)
            .header("x-forwarded-for", &self.client)
            .header("content-type", "application/json");
        if let Some(token) = token {
            request = request.header("authorization", format!("Bearer {token}"));
        }
        let response = self
            .router
            .clone()
            .oneshot(request.body(Body::from(body.to_string())).unwrap())
            .await
            .unwrap();
        let status = response.status();
        let bytes = response.into_body().collect().await.unwrap().to_bytes();
        (status, serde_json::from_slice(&bytes).unwrap_or_default())
    }

    /// Everything stored about the learners.
    async fn stored(&self) -> Vec<String> {
        let conn = self.db.connect().unwrap();
        let mut found = Vec::new();
        for sql in [
            "SELECT id || xp || COALESCE(deleted_at, '') FROM users ORDER BY id",
            "SELECT id FROM sessions",
            "SELECT user_id || step_id || status || attempts || updated_at FROM user_progress",
            "SELECT user_id || theme FROM user_preferences",
            "SELECT user_id || achievement_id FROM user_achievements",
            "SELECT event_type || COALESCE(user_id, '') FROM analytics_events",
            "SELECT id || title FROM learning_paths",
            "SELECT id || title FROM steps",
        ] {
            let mut rows = conn.query(sql, ()).await.unwrap();
            while let Some(row) = rows.next().await.unwrap() {
                found.push(row.get::<String>(0).unwrap());
            }
        }
        found
    }
}

fn token_of(user: &str) -> String {
    issue_token(JWT_SECRET, user, &format!("{user}@example.org"), 60).unwrap()
}

#[tokio::test]
async fn a_learner_reaches_only_their_own_data() {
    let api = Api::development().await;
    let before = api.stored().await;
    let bob = token_of("bob");
    for (method, uri, body) in learner_routes("alice") {
        let (status, _) = api.call(&method, &uri, None, &body).await;
        assert_eq!(status, StatusCode::UNAUTHORIZED, "no token: {method} {uri}");
        let (status, _) = api.call(&method, &uri, Some(&bob), &body).await;
        assert_eq!(status, StatusCode::FORBIDDEN, "bob: {method} {uri}");
    }
    assert_eq!(api.stored().await, before);

    let alice = token_of("alice");
    for (method, uri, body) in learner_routes("alice") {
        let (status, _) = api.call(&method, &uri, Some(&alice), &body).await;
        assert!(status.is_success(), "alice: {method} {uri}: {status}");
    }
    // The account is now closed: the same token no longer opens anything.
    let (status, _) = api
        .call(
            &Method::GET,
            "/api/v1/progress/alice",
            Some(&alice),
            &Value::Null,
        )
        .await;
    assert_eq!(status, StatusCode::UNAUTHORIZED);
}

#[tokio::test]
async fn an_event_belongs_to_the_caller() {
    let api = Api::development().await;
    let (status, _) = api
        .call(
            &Method::POST,
            "/api/v1/analytics/event",
            Some(&token_of("bob")),
            &json!({ "event_type": "seen" }),
        )
        .await;
    assert_eq!(status, StatusCode::CREATED);
    assert!(api.stored().await.contains(&"seenbob".to_string()));
}

#[tokio::test]
async fn admin_routes_need_the_configured_token() {
    let api = Api::development().await;
    let before = api.stored().await;
    let alice = token_of("alice");
    for (method, uri, body) in admin_routes() {
        for token in [None, Some(""), Some("dev-admin-token"), Some(&alice)] {
            let (status, _) = api.call(&method, uri, token, &body).await;
            assert_eq!(status, StatusCode::UNAUTHORIZED, "{method} {uri} {token:?}");
        }
    }
    assert_eq!(api.stored().await, before);
    let (status, _) = api
        .call(
            &Method::GET,
            "/api/v1/admin/stats",
            Some(ADMIN_TOKEN),
            &Value::Null,
        )
        .await;
    assert_eq!(status, StatusCode::OK);
}

#[tokio::test]
async fn a_missing_secret_opens_nothing() {
    let api = Api::start(&[("ENVIRONMENT", "development")]).await;
    for secret in ["", "dev-secret-change-in-production"] {
        let token = issue_token(secret, "alice", "alice@example.org", 60).unwrap();
        for (method, uri, body) in learner_routes("alice") {
            let (status, _) = api.call(&method, &uri, Some(&token), &body).await;
            assert_eq!(status, StatusCode::UNAUTHORIZED, "{method} {uri}");
        }
    }
    for token in ["", "dev-admin-token"] {
        let (status, _) = api
            .call(
                &Method::GET,
                "/api/v1/admin/stats",
                Some(token),
                &Value::Null,
            )
            .await;
        assert_eq!(status, StatusCode::UNAUTHORIZED);
    }
}

/// Closed unless the environment says "development": forgetting the variable opens nothing.
#[tokio::test]
async fn production_serves_only_public_content() {
    for environment in [None, Some("production"), Some("staging")] {
        let mut vars = vec![("JWT_SECRET", JWT_SECRET), ("ADMIN_TOKEN", ADMIN_TOKEN)];
        vars.extend(environment.map(|value| ("ENVIRONMENT", value)));
        let api = Api::start(&vars).await;
        let before = api.stored().await;

        for uri in [
            "/api/v1/health",
            "/api/v1/paths",
            "/api/v1/paths/a-path",
            "/api/v1/achievements",
        ] {
            let (status, _) = api.call(&Method::GET, uri, None, &Value::Null).await;
            assert_eq!(status, StatusCode::OK, "{uri}");
        }

        let alice = token_of("alice");
        for (method, uri, body) in learner_routes("alice") {
            let (status, _) = api.call(&method, &uri, Some(&alice), &body).await;
            assert_eq!(status, StatusCode::NOT_FOUND, "{method} {uri}");
        }
        for (method, uri, body) in admin_routes() {
            let (status, _) = api.call(&method, uri, Some(ADMIN_TOKEN), &body).await;
            assert_eq!(status, StatusCode::NOT_FOUND, "{method} {uri}");
        }
        let session = json!({ "session_token": "session-of-alice" });
        for (method, uri, body) in [
            (Method::POST, "/api/v1/auth/verify", &session),
            (Method::GET, "/swagger-ui/", &Value::Null),
            (Method::GET, "/api-docs/openapi.json", &Value::Null),
        ] {
            let (status, _) = api.call(&method, uri, None, body).await;
            assert_eq!(status, StatusCode::NOT_FOUND, "{method} {uri}");
        }
        assert_eq!(api.stored().await, before);
    }
}

#[tokio::test]
async fn code_sent_by_a_visitor_never_runs() {
    let api = Api::development().await;
    let marker = api._dir.path().join("ran");
    let code = format!("open({:?}, 'w')", marker.to_str().unwrap());
    let body = json!({ "language": "python", "version": "3", "code": code });
    let (status, _) = api
        .call(&Method::POST, "/api/v1/execute", None, &body)
        .await;
    assert!(!marker.exists(), "the code ran on the server");
    assert_eq!(status, StatusCode::NOT_FOUND);
}

/// The container is judged on its health: a busy minute must not make it look broken.
#[tokio::test]
async fn health_answers_when_the_limit_is_reached() {
    let api = Api::start(&[]).await;
    let mut refused = 0;
    for _ in 0..260 {
        let (status, _) = api
            .call(&Method::GET, "/api/v1/health", None, &Value::Null)
            .await;
        assert_eq!(status, StatusCode::OK);
        let (status, _) = api
            .call(&Method::GET, "/api/v1/paths", None, &Value::Null)
            .await;
        refused += usize::from(status == StatusCode::TOO_MANY_REQUESTS);
    }
    assert_eq!(refused, 60, "the other routes stay limited to 200");
}

/// A proxy adds the address it saw at the end; what comes before is the caller's word.
#[tokio::test]
async fn the_limit_follows_the_address_added_by_the_proxy() {
    let mut api = Api::start(&[]).await;
    let address = api.client.clone();
    let mut refused = 0;
    for n in 0..250 {
        api.client = format!("invented-{n}, {address}");
        let (status, _) = api
            .call(&Method::GET, "/api/v1/paths", None, &Value::Null)
            .await;
        refused += usize::from(status == StatusCode::TOO_MANY_REQUESTS);
    }
    assert_eq!(refused, 50);
}

#[tokio::test]
async fn progress_is_recorded() {
    let api = Api::development().await;
    let alice = token_of("alice");
    for step in ["s", "s2"] {
        let (status, _) = api
            .call(
                &Method::POST,
                &format!("/api/v1/progress/alice/step/{step}"),
                Some(&alice),
                &json!({ "path_id": "p" }),
            )
            .await;
        assert_eq!(status, StatusCode::OK, "{step}");
    }
    let (status, entry) = api
        .call(
            &Method::PATCH,
            "/api/v1/progress/alice/step/s",
            Some(&alice),
            &json!({ "attempts": 5 }),
        )
        .await;
    assert_eq!(status, StatusCode::OK);
    assert_eq!(entry["status"], "completed");
    assert_eq!(entry["attempts"], 5);
    // The date of the last activity moved for the step that existed already.
    assert!(!api.stored().await.iter().any(|row| row.contains("2020-")));
}

/// What every test of this file logs. One collector for the process: `tracing` remembers, for
/// all threads, that a message interests nobody.
static JOURNAL: Mutex<Vec<u8>> = Mutex::new(Vec::new());

struct Journal;

impl Write for Journal {
    fn write(&mut self, bytes: &[u8]) -> std::io::Result<usize> {
        JOURNAL.lock().unwrap().extend_from_slice(bytes);
        Ok(bytes.len())
    }
    fn flush(&mut self) -> std::io::Result<()> {
        Ok(())
    }
}

fn keep_journal() {
    static STARTED: Once = Once::new();
    STARTED.call_once(|| {
        tracing_subscriber::fmt()
            .json()
            // At "trace", the database driver writes the SQL text, here the data of the tests.
            .with_env_filter("trace,libsql=debug")
            .with_writer(|| Journal)
            .init()
    });
}

#[tokio::test]
async fn the_journal_names_nobody() {
    let api = Api::development().await;
    let alice = token_of("alice");
    let bob = token_of("bob");
    let secrets = json!({ "email": "alice@example.org", "token": "token-in-body",
        "new_password": "password-in-body", "session_token": "session-of-alice",
        "language": "cobol", "version": "1", "code": "code-of-visitor" });
    for uri in ["forgot-password", "reset-password", "verify"] {
        api.call(
            &Method::POST,
            &format!("/api/v1/auth/{uri}"),
            None,
            &secrets,
        )
        .await;
    }
    for uri in [
        "verify-email/token-in-path",
        "github/callback?code=token-in-query",
    ] {
        api.call(
            &Method::GET,
            &format!("/api/v1/auth/{uri}"),
            None,
            &Value::Null,
        )
        .await;
    }
    api.call(&Method::POST, "/api/v1/execute", None, &secrets)
        .await;
    let event = json!({ "event_type": "event-of-alice", "metadata": { "email": "alice@example.org" }, "user_id": "alice" });
    api.call(
        &Method::POST,
        "/api/v1/analytics/event",
        Some(&alice),
        &event,
    )
    .await;
    for token in [&bob, &alice] {
        for (method, uri, body) in learner_routes("alice") {
            api.call(&method, &uri, Some(token), &body).await;
        }
    }

    let text = String::from_utf8(JOURNAL.lock().unwrap().clone()).unwrap();
    assert!(
        text.contains("/api/v1/progress/:user_id"),
        "requests are still traced, by route"
    );
    for private in [
        "alice",
        "@example.org",
        "token-in-",
        "password-in-body",
        "code-of-visitor",
        &bob,
    ] {
        let line = text.lines().find(|line| line.contains(private));
        assert!(line.is_none(), "{private}: {line:?}");
    }
}

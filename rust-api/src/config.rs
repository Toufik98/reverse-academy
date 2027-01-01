/// Application configuration loaded from environment variables.
///
/// No `Debug`: it holds secrets.
#[derive(Clone)]
pub struct AppConfig {
    pub port: u16,
    /// "production" unless told otherwise: see [`AppConfig::is_development`].
    pub environment: String,
    pub turso_url: String,
    pub turso_auth_token: String,
    /// Empty when not configured: no learner token is accepted then.
    pub jwt_secret: String,
    /// Empty when not configured: no admin token is accepted then.
    pub admin_token: String,
    pub frontend_url: String,
}

impl AppConfig {
    pub fn from_env() -> Self {
        Self::from_vars(|name| std::env::var(name).ok())
    }

    pub fn from_vars(var: impl Fn(&str) -> Option<String>) -> Self {
        let or = |name: &str, default: &str| var(name).unwrap_or_else(|| default.to_string());
        Self {
            port: or("PORT", "8080").parse().expect("PORT must be a number"),
            environment: or("ENVIRONMENT", "production"),
            turso_url: or("TURSO_URL", "file:local.db"),
            turso_auth_token: or("TURSO_AUTH_TOKEN", ""),
            jwt_secret: or("JWT_SECRET", ""),
            admin_token: or("ADMIN_TOKEN", ""),
            frontend_url: or("FRONTEND_URL", "http://localhost:5173"),
        }
    }

    /// Accounts, progress, analytics, administration and the API documentation are not part of
    /// the published site: they are served only when `ENVIRONMENT` is exactly "development".
    pub fn is_development(&self) -> bool {
        self.environment == "development"
    }
}

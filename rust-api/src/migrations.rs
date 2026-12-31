//! Versioned SQL migrations: each file runs once, in its own transaction.

/// Files in order. Append only: a published migration never changes.
const MIGRATIONS: [&str; 11] = [
    include_str!("../migrations/001_create_users.sql"),
    include_str!("../migrations/002_create_sessions.sql"),
    include_str!("../migrations/003_create_paths.sql"),
    include_str!("../migrations/004_create_progress.sql"),
    include_str!("../migrations/005_create_achievements.sql"),
    include_str!("../migrations/006_create_preferences.sql"),
    include_str!("../migrations/007_create_email_tokens.sql"),
    include_str!("../migrations/008_create_oauth_accounts.sql"),
    include_str!("../migrations/009_create_analytics.sql"),
    include_str!("../migrations/010_expand_constraints.sql"),
    include_str!("../migrations/011_block_replay_of_010.sql"),
];

/// Last migration that ran before versions were recorded.
const LAST_UNTRACKED: usize = 10;

/// Applies the missing migrations. Any failure is returned: the API must not start on a
/// half-migrated schema.
pub async fn run(db: &libsql::Database) -> Result<(), libsql::Error> {
    let conn = db.connect()?;
    conn.execute_batch(
        "CREATE TABLE IF NOT EXISTS schema_migrations (
            version    INTEGER PRIMARY KEY,
            applied_at TEXT NOT NULL DEFAULT (datetime('now'))
        );",
    )
    .await?;

    let mut done = count(
        &conn,
        "SELECT COALESCE(MAX(version), 0) FROM schema_migrations",
    )
    .await?;
    // Databases created before versioning already carry the wider constraints of 010.
    if done == 0
        && count(
            &conn,
            "SELECT COUNT(*) FROM sqlite_master WHERE name = 'steps' AND sql LIKE '%sandbox%'",
        )
        .await?
            == 1
    {
        for version in 1..=LAST_UNTRACKED {
            conn.execute(
                "INSERT INTO schema_migrations (version) VALUES (?1)",
                [version as i64],
            )
            .await?;
        }
        done = LAST_UNTRACKED;
    }

    for (index, sql) in MIGRATIONS.iter().enumerate().skip(done) {
        let version = index + 1;
        // Foreign keys are on by default in libSQL: dropping a table to rebuild it would
        // delete the rows that reference it. The setting has no effect inside a transaction.
        let batch = format!(
            "PRAGMA foreign_keys = OFF;\nBEGIN IMMEDIATE;\n{sql}\nINSERT INTO schema_migrations (version) VALUES ({version});\nCOMMIT;\nPRAGMA foreign_keys = ON;"
        );
        if let Err(error) = conn.execute_batch(&batch).await {
            let _ = conn.execute_batch("ROLLBACK;").await;
            tracing::error!("Migration {version} failed: {error}");
            return Err(error);
        }
        tracing::info!("Applied migration {version}");
    }
    Ok(())
}

async fn count(conn: &libsql::Connection, sql: &str) -> Result<usize, libsql::Error> {
    let mut rows = conn.query(sql, ()).await?;
    let row = rows.next().await?.expect("aggregate query returns one row");
    Ok(row.get::<i64>(0)? as usize)
}

#[cfg(test)]
mod tests {
    use super::*;

    const LEARNER: &str = "
        INSERT INTO users (id, email, username) VALUES ('u', 'u@example.org', 'u');
        INSERT INTO learning_paths (id, slug, title, domain, mode, difficulty)
            VALUES ('p', 'p', 't', 'd', 'fix-broken', 'beginner');
        INSERT INTO steps (id, path_id, order_index, title, step_type) VALUES ('s', 'p', 1, 't', 'quiz');
        INSERT INTO user_progress (id, user_id, path_id, step_id, status)
            VALUES ('g', 'u', 'p', 's', 'completed');";

    /// A new connection to an in-memory database would be empty: use a file, as in production.
    async fn database() -> (tempfile::TempDir, libsql::Database) {
        let dir = tempfile::tempdir().unwrap();
        let db = libsql::Builder::new_local(dir.path().join("t.db"))
            .build()
            .await
            .unwrap();
        (dir, db)
    }

    async fn rows(db: &libsql::Database, table: &str) -> usize {
        let conn = db.connect().unwrap();
        count(&conn, &format!("SELECT COUNT(*) FROM {table}"))
            .await
            .unwrap()
    }

    async fn insert_learner(db: &libsql::Database) {
        db.connect().unwrap().execute_batch(LEARNER).await.unwrap();
    }

    /// What the binaries before versioning do at every start.
    async fn start_old_binary(db: &libsql::Database, files: usize) {
        let conn = db.connect().unwrap();
        for sql in &MIGRATIONS[..files] {
            let _ = conn.execute_batch(sql).await;
        }
    }

    async fn assert_learner_kept(db: &libsql::Database) {
        for table in ["users", "learning_paths", "steps", "user_progress"] {
            assert_eq!(rows(db, table).await, 1, "{table}");
        }
    }

    #[tokio::test]
    async fn old_binaries_did_erase_progress() {
        let (_dir, db) = database().await;
        start_old_binary(&db, 10).await;
        insert_learner(&db).await;
        start_old_binary(&db, 10).await;
        assert_eq!(rows(&db, "user_progress").await, 0);
    }

    #[tokio::test]
    async fn restart_keeps_progress() {
        let (_dir, db) = database().await;
        run(&db).await.unwrap();
        insert_learner(&db).await;
        run(&db).await.unwrap();
        assert_learner_kept(&db).await;
        assert_eq!(rows(&db, "schema_migrations").await, MIGRATIONS.len());
    }

    #[tokio::test]
    async fn untracked_production_database_is_adopted() {
        let (_dir, db) = database().await;
        start_old_binary(&db, 10).await;
        insert_learner(&db).await;
        run(&db).await.unwrap();
        assert_learner_kept(&db).await;
    }

    #[tokio::test]
    async fn database_older_than_010_keeps_progress() {
        let (_dir, db) = database().await;
        start_old_binary(&db, 9).await;
        insert_learner(&db).await;
        run(&db).await.unwrap();
        assert_learner_kept(&db).await;
        // The wider constraint is in place and references are still enforced.
        let conn = db.connect().unwrap();
        conn.execute_batch("INSERT INTO steps (id, path_id, order_index, title, step_type) VALUES ('s2', 'p', 2, 't', 'sandbox');")
            .await
            .unwrap();
        assert!(conn
            .execute_batch("INSERT INTO steps (id, path_id, order_index, title, step_type) VALUES ('s3', 'absent', 1, 't', 'quiz');")
            .await
            .is_err());
    }

    #[tokio::test]
    async fn rolling_back_the_image_keeps_progress() {
        let (_dir, db) = database().await;
        run(&db).await.unwrap();
        insert_learner(&db).await;
        start_old_binary(&db, 10).await;
        assert_learner_kept(&db).await;
    }
}

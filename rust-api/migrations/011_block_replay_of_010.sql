-- Migration 011: stop older binaries from replaying migration 010.
-- They replay every migration at each start, and 010 drops learning_paths and steps, which
-- cascades to user_progress. With this one-column table in place, the first INSERT of 010 fails
-- and its DROP statements are never reached, so rolling back an image keeps the learners' data.
CREATE TABLE learning_paths_new (guard INTEGER);

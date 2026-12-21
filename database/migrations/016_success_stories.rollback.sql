-- Rollback: 016_success_stories.rollback.sql

BEGIN;

DROP INDEX IF EXISTS idx_success_stories_published_order;
DROP TABLE IF EXISTS success_stories;

COMMIT;

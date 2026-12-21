-- Migration: 016_success_stories.sql
-- Description: Create success_stories table with updated_at trigger and ordering index.

BEGIN;

CREATE TABLE IF NOT EXISTS success_stories (
  id           UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  name         TEXT        NOT NULL,
  role_title   TEXT        NOT NULL,
  company      TEXT,
  program_id   UUID        REFERENCES programs(id) ON DELETE SET NULL,
  quote        TEXT        NOT NULL,
  image_url    TEXT        NOT NULL,
  is_published BOOLEAN     NOT NULL DEFAULT TRUE,
  sort_order   INT         NOT NULL DEFAULT 0,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_success_stories_published_order
  ON success_stories (is_published, sort_order, created_at DESC);

DO $do$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_trigger
    WHERE tgname = 'trg_success_stories_updated_at'
      AND tgrelid = 'success_stories'::regclass
      AND NOT tgisinternal
  ) THEN
    CREATE TRIGGER trg_success_stories_updated_at
      BEFORE UPDATE ON success_stories
      FOR EACH ROW EXECUTE FUNCTION set_updated_at();
  END IF;
END
$do$;

COMMIT;

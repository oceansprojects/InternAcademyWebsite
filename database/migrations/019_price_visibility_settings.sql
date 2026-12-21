-- Migration: 019_price_visibility_settings.sql
-- Description: Add global site_settings key-value store (default show_course_prices = false)
--              and per-program nullable show_price override column.

BEGIN;

CREATE TABLE IF NOT EXISTS site_settings (
  key        TEXT        PRIMARY KEY,
  value      JSONB       NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

DROP TRIGGER IF EXISTS trg_site_settings_updated_at ON site_settings;
CREATE TRIGGER trg_site_settings_updated_at
  BEFORE UPDATE ON site_settings
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

INSERT INTO site_settings (key, value)
VALUES ('show_course_prices', 'false'::jsonb)
ON CONFLICT (key) DO NOTHING;

ALTER TABLE programs
  ADD COLUMN IF NOT EXISTS show_price BOOLEAN DEFAULT NULL;

COMMIT;

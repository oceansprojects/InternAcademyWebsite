-- Rollback: 019_price_visibility_settings.rollback.sql

BEGIN;

ALTER TABLE programs
  DROP COLUMN IF EXISTS show_price;

DROP TRIGGER IF EXISTS trg_site_settings_updated_at ON site_settings;
DROP TABLE IF EXISTS site_settings;

COMMIT;

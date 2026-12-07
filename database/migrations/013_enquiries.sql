-- Migration: 013_enquiries.sql
-- Description: Purely additive migration creating reference tables (colleges, cities),
--              enquiries table, program_enquiry_domains mapping, and enquiry_rate_limits.
-- Idempotent: Safe to run multiple times without modifying or redefining any existing table or function.

BEGIN;

-- Create updated_at trigger helper ONLY if it does not already exist
DO $do$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE p.proname = 'set_updated_at'
      AND n.nspname = 'public'
  ) THEN
    EXECUTE $fn$
      CREATE FUNCTION set_updated_at()
      RETURNS TRIGGER AS $$
      BEGIN
        NEW.updated_at = NOW();
        RETURN NEW;
      END;
      $$ LANGUAGE plpgsql
    $fn$;
  END IF;
END
$do$;

-- =============================================================================
-- 1. COLLEGES REFERENCE TABLE
-- =============================================================================
CREATE TABLE IF NOT EXISTS colleges (
  id                           UUID             PRIMARY KEY DEFAULT gen_random_uuid(),
  name                         TEXT             NOT NULL,
  source_name                  TEXT             NOT NULL,
  normalized_name              TEXT             NOT NULL,
  aliases                      TEXT[]           NOT NULL DEFAULT '{}',
  normalized_aliases           TEXT[]           NOT NULL DEFAULT '{}',
  institution_type             TEXT             NOT NULL,
  affiliation                  TEXT,
  city                         TEXT             NOT NULL,
  district                     TEXT,
  state                        TEXT             NOT NULL,
  latitude                     DOUBLE PRECISION,
  longitude                    DOUBLE PRECISION,
  distance_km_from_aurangabad  NUMERIC(6, 2),
  distance_method              TEXT             NOT NULL CHECK (distance_method IN ('haversine', 'district_hq')),
  source                       TEXT             NOT NULL,
  source_record_id             TEXT             NOT NULL,
  source_url                   TEXT,
  verified_on                  DATE,
  is_active                    BOOLEAN          NOT NULL DEFAULT TRUE,
  created_at                   TIMESTAMPTZ      NOT NULL DEFAULT NOW(),
  updated_at                   TIMESTAMPTZ      NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_colleges_distance_method CHECK (
    (distance_method = 'haversine' AND distance_km_from_aurangabad IS NOT NULL)
    OR (distance_method = 'district_hq' AND distance_km_from_aurangabad IS NULL)
  ),
  UNIQUE (normalized_name, city)
);

CREATE INDEX IF NOT EXISTS idx_colleges_norm_name_prefix
  ON colleges (LOWER(normalized_name) text_pattern_ops)
  WHERE is_active = TRUE;

CREATE INDEX IF NOT EXISTS idx_colleges_name_prefix
  ON colleges (LOWER(name) text_pattern_ops)
  WHERE is_active = TRUE;

CREATE INDEX IF NOT EXISTS idx_colleges_city_prefix
  ON colleges (LOWER(city) text_pattern_ops)
  WHERE is_active = TRUE;

CREATE INDEX IF NOT EXISTS idx_colleges_aliases_gin
  ON colleges USING GIN (normalized_aliases);

DO $do$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_trigger
    WHERE tgname = 'trg_colleges_updated_at'
      AND tgrelid = 'colleges'::regclass
      AND NOT tgisinternal
  ) THEN
    CREATE TRIGGER trg_colleges_updated_at
      BEFORE UPDATE ON colleges
      FOR EACH ROW EXECUTE FUNCTION set_updated_at();
  END IF;
END
$do$;

-- =============================================================================
-- 2. CITIES REFERENCE TABLE
-- =============================================================================
CREATE TABLE IF NOT EXISTS cities (
  id                  UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  name                TEXT        NOT NULL,
  normalized_name     TEXT        NOT NULL,
  state_name          TEXT        NOT NULL,
  state_code          TEXT        NOT NULL,
  aliases             TEXT[]      NOT NULL DEFAULT '{}',
  normalized_aliases  TEXT[]      NOT NULL DEFAULT '{}',
  source              TEXT        NOT NULL,
  is_active           BOOLEAN     NOT NULL DEFAULT TRUE,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (normalized_name, state_code)
);

CREATE INDEX IF NOT EXISTS idx_cities_norm_name_prefix
  ON cities (LOWER(normalized_name) text_pattern_ops)
  WHERE is_active = TRUE;

CREATE INDEX IF NOT EXISTS idx_cities_name_prefix
  ON cities (LOWER(name) text_pattern_ops)
  WHERE is_active = TRUE;

CREATE INDEX IF NOT EXISTS idx_cities_aliases_gin
  ON cities USING GIN (normalized_aliases);

DO $do$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_trigger
    WHERE tgname = 'trg_cities_updated_at'
      AND tgrelid = 'cities'::regclass
      AND NOT tgisinternal
  ) THEN
    CREATE TRIGGER trg_cities_updated_at
      BEFORE UPDATE ON cities
      FOR EACH ROW EXECUTE FUNCTION set_updated_at();
  END IF;
END
$do$;

-- =============================================================================
-- 3. ENQUIRIES TABLE
-- =============================================================================
CREATE TABLE IF NOT EXISTS enquiries (
  id                      UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  full_name               TEXT        NOT NULL,
  email                   TEXT        NOT NULL,
  phone_country_code      TEXT        NOT NULL,
  phone_national          TEXT        NOT NULL,
  phone_e164              TEXT        NOT NULL,
  whatsapp_country_code   TEXT        NOT NULL,
  whatsapp_national       TEXT        NOT NULL,
  whatsapp_e164           TEXT        NOT NULL,
  whatsapp_same_as_phone  BOOLEAN     NOT NULL DEFAULT FALSE,
  enquiry_type            TEXT        NOT NULL,
  interest_domain         TEXT        NOT NULL,
  other_interest          TEXT,
  college_id              UUID        REFERENCES colleges(id) ON DELETE RESTRICT,
  other_college_name      TEXT,
  city_id                 UUID        NOT NULL REFERENCES cities(id) ON DELETE RESTRICT,
  city_name               TEXT        NOT NULL,
  state_name              TEXT        NOT NULL,
  academic_year           TEXT        NOT NULL,
  education_type          TEXT        NOT NULL,
  other_education_type    TEXT,
  recommended_program_id  UUID        REFERENCES programs(id) ON DELETE SET NULL,
  status                  TEXT        NOT NULL DEFAULT 'new',
  admin_notes             TEXT,
  consent_given_at        TIMESTAMPTZ NOT NULL,
  utm_source              TEXT,
  utm_medium              TEXT,
  utm_campaign            TEXT,
  ip_hash                 TEXT,
  user_agent              TEXT,
  submission_count        INT         NOT NULL DEFAULT 1,
  last_submitted_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at              TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at              TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  CONSTRAINT chk_enquiries_email_lower
    CHECK (email = LOWER(email)),
  CONSTRAINT chk_enquiries_enquiry_type
    CHECK (enquiry_type IN ('internship', 'training', 'both', 'exploring')),
  CONSTRAINT chk_enquiries_interest_domain
    CHECK (interest_domain IN (
      'python-full-stack',
      'java-full-stack',
      'web-development',
      'data-science',
      'data-engineering',
      'ai-ml',
      'ui-ux-design',
      'not-sure',
      'other'
    )),
  CONSTRAINT chk_enquiries_academic_year
    CHECK (academic_year IN ('first', 'second', 'third', 'fourth', 'diploma')),
  CONSTRAINT chk_enquiries_education_type
    CHECK (education_type IN (
      'btech', 'be', 'bsc', 'bca', 'bcs', 'bcom',
      'diploma', 'mtech', 'me', 'mca', 'msc', 'other'
    )),
  CONSTRAINT chk_enquiries_status
    CHECK (status IN ('new', 'contacted', 'in_progress', 'converted', 'closed')),
  CONSTRAINT chk_enquiries_submission_count
    CHECK (submission_count >= 1),
  CONSTRAINT chk_enquiries_college_xor
    CHECK (
      (college_id IS NOT NULL AND other_college_name IS NULL)
      OR (college_id IS NULL AND other_college_name IS NOT NULL AND LENGTH(BTRIM(other_college_name)) >= 2)
    ),
  CONSTRAINT chk_enquiries_other_interest
    CHECK (
      (interest_domain <> 'other' AND other_interest IS NULL)
      OR (interest_domain = 'other' AND other_interest IS NOT NULL AND LENGTH(BTRIM(other_interest)) >= 2)
    ),
  CONSTRAINT chk_enquiries_other_education
    CHECK (
      (education_type <> 'other' AND other_education_type IS NULL)
      OR (education_type = 'other' AND other_education_type IS NOT NULL AND LENGTH(BTRIM(other_education_type)) >= 2)
    )
);

CREATE INDEX IF NOT EXISTS idx_enquiries_created_at_desc
  ON enquiries (created_at DESC);

CREATE INDEX IF NOT EXISTS idx_enquiries_status
  ON enquiries (status);

CREATE INDEX IF NOT EXISTS idx_enquiries_enquiry_type
  ON enquiries (enquiry_type);

CREATE INDEX IF NOT EXISTS idx_enquiries_interest_domain
  ON enquiries (interest_domain);

CREATE INDEX IF NOT EXISTS idx_enquiries_email_lower
  ON enquiries (LOWER(email));

CREATE INDEX IF NOT EXISTS idx_enquiries_phone_e164
  ON enquiries (phone_e164);

CREATE INDEX IF NOT EXISTS idx_enquiries_full_name_prefix
  ON enquiries (LOWER(full_name) text_pattern_ops);

CREATE INDEX IF NOT EXISTS idx_enquiries_other_college_prefix
  ON enquiries (LOWER(other_college_name) text_pattern_ops)
  WHERE other_college_name IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_enquiries_city_name_prefix
  ON enquiries (LOWER(city_name) text_pattern_ops);

DO $do$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_trigger
    WHERE tgname = 'trg_enquiries_updated_at'
      AND tgrelid = 'enquiries'::regclass
      AND NOT tgisinternal
  ) THEN
    CREATE TRIGGER trg_enquiries_updated_at
      BEFORE UPDATE ON enquiries
      FOR EACH ROW EXECUTE FUNCTION set_updated_at();
  END IF;
END
$do$;

-- =============================================================================
-- 4. PROGRAM <-> ENQUIRY DOMAIN MAPPING
-- =============================================================================
CREATE TABLE IF NOT EXISTS program_enquiry_domains (
  program_id  UUID        NOT NULL REFERENCES programs(id) ON DELETE CASCADE,
  domain_key  TEXT        NOT NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (program_id, domain_key),
  CONSTRAINT chk_program_enquiry_domain_key
    CHECK (domain_key IN (
      'python-full-stack',
      'java-full-stack',
      'web-development',
      'data-science',
      'data-engineering',
      'ai-ml',
      'ui-ux-design'
    ))
);

CREATE INDEX IF NOT EXISTS idx_program_enquiry_domains_domain_key
  ON program_enquiry_domains (domain_key);

-- =============================================================================
-- 5. DB-BACKED RATE LIMITING FOR ENQUIRIES
-- =============================================================================
CREATE TABLE IF NOT EXISTS enquiry_rate_limits (
  rate_key       TEXT        PRIMARY KEY,
  window_start   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  request_count  INT         NOT NULL DEFAULT 1,
  expires_at     TIMESTAMPTZ NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_enquiry_rate_limits_expires_at
  ON enquiry_rate_limits (expires_at);

COMMIT;

-- Migration: 018_opportunities_open_index.sql
-- Description: Add partial index on active internship_opportunities and SQL helper is_open_opportunity.

BEGIN;

CREATE INDEX IF NOT EXISTS idx_internship_opps_open
  ON internship_opportunities (status, application_deadline)
  WHERE status = 'active' AND is_active = TRUE;

CREATE OR REPLACE FUNCTION is_open_opportunity(
  p_status opportunity_status,
  p_is_active BOOLEAN,
  p_deadline TIMESTAMPTZ
) RETURNS BOOLEAN AS $$
  SELECT
    p_status = 'active'
    AND p_is_active = TRUE
    AND (p_deadline IS NULL OR p_deadline > NOW());
$$ LANGUAGE SQL STABLE;

COMMIT;

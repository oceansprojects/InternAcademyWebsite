-- Rollback: 018_opportunities_open_index.rollback.sql

BEGIN;

DROP FUNCTION IF EXISTS is_open_opportunity(opportunity_status, BOOLEAN, TIMESTAMPTZ);
DROP INDEX IF EXISTS idx_internship_opps_open;

COMMIT;

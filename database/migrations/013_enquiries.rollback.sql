-- Rollback for Migration: 013_enquiries.sql
-- Reverses all tables, triggers, and indexes created in 013_enquiries.sql.

BEGIN;

DROP TRIGGER IF EXISTS trg_enquiries_updated_at ON enquiries;
DROP TRIGGER IF EXISTS trg_cities_updated_at ON cities;
DROP TRIGGER IF EXISTS trg_colleges_updated_at ON colleges;

DROP TABLE IF EXISTS enquiry_rate_limits;
DROP TABLE IF EXISTS program_enquiry_domains;
DROP TABLE IF EXISTS enquiries;
DROP TABLE IF EXISTS cities;
DROP TABLE IF EXISTS colleges;

COMMIT;

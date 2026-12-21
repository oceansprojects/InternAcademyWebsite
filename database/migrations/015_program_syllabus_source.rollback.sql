-- Rollback: 015_program_syllabus_source.rollback.sql

BEGIN;

ALTER TABLE programs DROP CONSTRAINT IF EXISTS chk_programs_syllabus_source;
ALTER TABLE programs DROP COLUMN IF EXISTS syllabus_source;

COMMIT;

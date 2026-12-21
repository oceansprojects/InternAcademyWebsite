-- Migration: 015_program_syllabus_source.sql
-- Description: Add syllabus_source enum-like check column to programs without touching syllabus_url.

BEGIN;

ALTER TABLE programs
  ADD COLUMN IF NOT EXISTS syllabus_source TEXT NOT NULL DEFAULT 'none';

DO $do$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'chk_programs_syllabus_source'
  ) THEN
    ALTER TABLE programs
      ADD CONSTRAINT chk_programs_syllabus_source
      CHECK (syllabus_source IN ('none', 'url', 'local'));
  END IF;
END
$do$;

UPDATE programs
SET syllabus_source = 'url'
WHERE syllabus_source = 'none'
  AND syllabus_url IS NOT NULL
  AND BTRIM(syllabus_url) <> ''
  AND BTRIM(syllabus_url) <> '#';

COMMIT;

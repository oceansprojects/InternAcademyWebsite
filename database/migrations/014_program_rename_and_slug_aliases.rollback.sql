-- Rollback: 014_program_rename_and_slug_aliases.rollback.sql

BEGIN;

DELETE FROM program_enquiry_domains
WHERE domain_key = 'full-stack';

UPDATE programs
SET
  slug = 'python-full-stack-development',
  title = 'Python Full Stack Development',
  subtitle = 'Python Web Applications, APIs & Modern Frontends',
  meta_title = 'Python Full Stack Development Cohort | InternAcademy CSN',
  updated_at = NOW()
WHERE slug = 'full-stack-development'
  AND NOT EXISTS (
    SELECT 1 FROM programs WHERE slug = 'python-full-stack-development'
  );

DROP INDEX IF EXISTS idx_program_slug_aliases_program;
DROP TABLE IF EXISTS program_slug_aliases;

COMMIT;

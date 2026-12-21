-- Migration: 014_program_rename_and_slug_aliases.sql
-- Description: Rename Python Full Stack Development -> Full Stack Development,
--              add program_slug_aliases so legacy slugs keep resolving cleanly,
--              and allow both 'full-stack' and legacy 'python-full-stack' enquiry domains.

BEGIN;

CREATE TABLE IF NOT EXISTS program_slug_aliases (
  old_slug   TEXT        PRIMARY KEY,
  program_id UUID        NOT NULL REFERENCES programs(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_program_slug_aliases_program
  ON program_slug_aliases (program_id);

UPDATE programs
SET
  slug = 'full-stack-development',
  title = 'Full Stack Development',
  subtitle = 'Full-Stack Web Applications with React & FastAPI',
  meta_title = 'Full Stack Development Cohort | InternAcademy CSN',
  meta_description = 'Become a job-ready full-stack developer. Master React, FastAPI, REST APIs, PostgreSQL, MongoDB, Docker, and cloud deployment with hands-on training.',
  updated_at = NOW()
WHERE slug = 'python-full-stack-development'
  AND NOT EXISTS (
    SELECT 1 FROM programs WHERE slug = 'full-stack-development'
  );

INSERT INTO program_slug_aliases (old_slug, program_id)
SELECT 'python-full-stack-development', id
FROM programs
WHERE slug = 'full-stack-development'
ON CONFLICT (old_slug) DO NOTHING;

UPDATE program_overview po
SET intro_text = '{"bold_intro":"Become an industry-ready full-stack developer equipped to design, build, and deploy modern web applications with React and FastAPI.","paragraphs":["Our 24-week intensive cohort takes you from JavaScript, React, and Tailwind CSS fundamentals to scalable FastAPI backends with PostgreSQL, MongoDB, and JWT authentication.","You will build real-world full-stack systems alongside engineering mentors and ship tested, containerized applications."],"master_points":["Build responsive, accessible web interfaces with HTML, CSS, JavaScript, and React","Design secure, high-performance REST APIs and async backends with FastAPI","Persist and model application data across PostgreSQL and MongoDB","Containerize, test, and deploy full-stack applications with Docker and CI/CD"]}'
FROM programs p
WHERE po.program_id = p.id
  AND p.slug = 'full-stack-development'
  AND po.intro_text LIKE '%Become an industry-ready Python full-stack developer%';

DO $do$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'chk_enquiries_interest_domain'
      AND pg_get_constraintdef(oid) NOT LIKE '%''full-stack''%'
  ) THEN
    ALTER TABLE enquiries DROP CONSTRAINT chk_enquiries_interest_domain;
    ALTER TABLE enquiries ADD CONSTRAINT chk_enquiries_interest_domain
      CHECK (interest_domain IN (
        'full-stack',
        'python-full-stack',
        'java-full-stack',
        'web-development',
        'data-science',
        'data-engineering',
        'ai-ml',
        'ui-ux-design',
        'not-sure',
        'other'
      ));
  END IF;
END
$do$;

DO $do$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'chk_program_enquiry_domain_key'
      AND pg_get_constraintdef(oid) NOT LIKE '%''full-stack''%'
  ) THEN
    ALTER TABLE program_enquiry_domains DROP CONSTRAINT chk_program_enquiry_domain_key;
    ALTER TABLE program_enquiry_domains ADD CONSTRAINT chk_program_enquiry_domain_key
      CHECK (domain_key IN (
        'full-stack',
        'python-full-stack',
        'java-full-stack',
        'web-development',
        'data-science',
        'data-engineering',
        'ai-ml',
        'ui-ux-design'
      ));
  END IF;
END
$do$;

INSERT INTO program_enquiry_domains (program_id, domain_key)
SELECT id, 'full-stack'
FROM programs
WHERE slug = 'full-stack-development'
ON CONFLICT (program_id, domain_key) DO NOTHING;

COMMIT;

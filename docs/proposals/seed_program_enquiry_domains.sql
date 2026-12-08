-- REVIEWABLE PROPOSAL ONLY — DO NOT RUN AUTOMATICALLY
-- Agreed Phase 0 / Phase 3 decisions:
--   * python-full-stack-development -> 'python-full-stack' (NOT 'web-development')
--   * data-engineering -> 'data-engineering'
--   * data-analyst -> none
-- Run manually only after reviewing slugs in the live `programs` table.

BEGIN;

INSERT INTO program_enquiry_domains (program_id, domain_key)
SELECT p.id, v.domain_key
FROM (
  VALUES
    ('python-full-stack-development', 'python-full-stack'),
    ('data-engineering', 'data-engineering')
) AS v(slug, domain_key)
JOIN programs p ON p.slug = v.slug
ON CONFLICT (program_id, domain_key) DO NOTHING;

COMMIT;

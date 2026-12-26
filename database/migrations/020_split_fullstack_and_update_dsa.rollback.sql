-- Rollback for Migration 020: Restore Full Stack Development & DSA with Python links cleanly.
-- Safe rollback helper; does not delete enquiries or enrollments.

DELETE FROM program_slug_aliases WHERE old_slug = 'dsa-with-python';

UPDATE programs
SET
  slug = 'dsa-with-python',
  title = 'Data Structures & Algorithms (DSA) with Python',
  subtitle = 'Problem Solving, Core Structures & Coding Interviews',
  duration_weeks = 24,
  updated_at = NOW()
WHERE id = 'cbd0230f-322c-43b6-8ab7-64d438eaf7a4'::uuid;

UPDATE programs
SET
  slug = 'full-stack-development',
  title = 'Full Stack Development',
  subtitle = 'Full-Stack Web Applications with React & FastAPI',
  updated_at = NOW()
WHERE id = '10000000-0000-0000-0000-000000000001'::uuid;

UPDATE programs
SET is_published = FALSE, updated_at = NOW()
WHERE id = '40000000-0000-0000-0000-000000000004'::uuid;

UPDATE blog_posts
SET
  content = REPLACE(
    REPLACE(content, '(/courses?track=full-stack)', '(/courses/full-stack-development)'),
    '(/courses/dsa-with-python-java-c)',
    '(/courses/dsa-with-python)'
  ),
  updated_at = NOW()
WHERE content LIKE '%/courses?track=full-stack%'
   OR content LIKE '%/courses/dsa-with-python-java-c%';

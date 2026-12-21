-- Rollback: 017_blog_posts_enrichment.rollback.sql

BEGIN;

ALTER TABLE blog_posts
  DROP COLUMN IF EXISTS is_featured,
  DROP COLUMN IF EXISTS tags,
  DROP COLUMN IF EXISTS author_avatar_url,
  DROP COLUMN IF EXISTS author_name,
  DROP COLUMN IF EXISTS category;

COMMIT;

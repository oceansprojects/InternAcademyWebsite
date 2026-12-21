-- Migration: 017_blog_posts_enrichment.sql
-- Description: Add editorial metadata columns to blog_posts while preserving all existing columns.

BEGIN;

ALTER TABLE blog_posts
  ADD COLUMN IF NOT EXISTS category          TEXT,
  ADD COLUMN IF NOT EXISTS author_name       TEXT,
  ADD COLUMN IF NOT EXISTS author_avatar_url TEXT,
  ADD COLUMN IF NOT EXISTS tags              TEXT[]  NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS is_featured       BOOLEAN NOT NULL DEFAULT FALSE;

COMMIT;

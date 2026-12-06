-- Rollback: 009_later_and_folders (reverse order of the up migration)

DROP INDEX IF EXISTS idx_feeds_folder;
ALTER TABLE feeds DROP COLUMN IF EXISTS folder_id;
DROP TABLE IF EXISTS folders;

DROP INDEX IF EXISTS idx_articles_later;
ALTER TABLE articles DROP COLUMN IF EXISTS later_at;

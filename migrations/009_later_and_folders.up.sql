-- Migration: 009_later_and_folders
-- Description: "Plus tard" queue (articles.later_at) and feed folders.

-- Saved-for-later timestamp; cleared only by an explicit removal.
ALTER TABLE articles ADD COLUMN IF NOT EXISTS later_at TIMESTAMPTZ;
CREATE INDEX IF NOT EXISTS idx_articles_later ON articles (later_at) WHERE later_at IS NOT NULL;

-- Folders group a user's feeds; deleting one leaves its feeds without a folder.
CREATE TABLE IF NOT EXISTS folders (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    name VARCHAR(120) NOT NULL,
    position INTEGER NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (user_id, name)
);

ALTER TABLE feeds ADD COLUMN IF NOT EXISTS folder_id UUID REFERENCES folders(id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS idx_feeds_folder ON feeds (folder_id);

import type { Feed } from '../api/feeds';

export type FeedHealth = 'ok' | 'error' | 'silent';

const SILENT_AFTER_MS = 30 * 24 * 3600 * 1000;

/**
 * Failing: the last fetch failed (`fetch_error`). Silent: not failing, and no
 * article for 30 days (or none at all). `last_fetched_at` is not used: it is
 * written on failed fetches too.
 */
export function feedHealth(f: Pick<Feed, 'fetch_error' | 'last_article_at'>, now = Date.now()): FeedHealth {
    if (f.fetch_error) return 'error';
    if (!f.last_article_at || now - new Date(f.last_article_at).getTime() > SILENT_AFTER_MS) return 'silent';
    return 'ok';
}

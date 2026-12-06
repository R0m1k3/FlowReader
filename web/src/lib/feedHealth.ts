import type { Feed } from '../api/feeds';

export type FeedHealth = 'ok' | 'error' | 'silent';

const SILENT_AFTER_MS = 30 * 24 * 3600 * 1000;

/**
 * Failing: the last fetch failed (`fetch_error`). Silent: not failing, and no
 * article for 30 days (or none at all). A feed never fetched yet
 * (`last_fetched_at` null), or created less than 30 days ago without any
 * article, is not silent: it has not had the time to publish.
 */
export function feedHealth(
    f: Pick<Feed, 'fetch_error' | 'last_article_at' | 'last_fetched_at' | 'created_at'>,
    now = Date.now(),
): FeedHealth {
    if (f.fetch_error) return 'error';
    if (!f.last_fetched_at) return 'ok';
    if (!f.last_article_at) {
        const age = now - new Date(f.created_at).getTime();
        return age < SILENT_AFTER_MS ? 'ok' : 'silent';
    }
    return now - new Date(f.last_article_at).getTime() > SILENT_AFTER_MS ? 'silent' : 'ok';
}

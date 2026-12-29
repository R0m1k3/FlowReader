import { apiFetch } from './client';

export { ApiError } from './client';

/** List item: light payload (no HTML content). */
export interface Article {
    id: string;
    feed_id: string;
    title: string;
    url?: string;
    excerpt?: string;
    ai_summary?: string;
    author?: string;
    image_url?: string;
    published_at?: string;
    sort_at: string;
    is_read: boolean;
    is_favorite: boolean;
    read_at?: string;
    /** Set while the article is in the "Plus tard" queue. */
    later_at?: string;
    created_at: string;
    word_count: number;
    reading_time: number;
    feed_title?: string;
}

/** Full article returned by GET /articles/{id}. HTML is sanitized server-side. */
export interface ArticleDetail extends Article {
    content?: string;
    summary?: string;
}

export interface ListArticlesOptions {
    limit?: number;
    cursor?: string;
    unread?: boolean;
    excludeLater?: boolean;
    favorites?: boolean;
    feedId?: string | null;
}

/** Result of a bulk mark; `batch_at` identifies it for undo (null when nothing changed). */
export interface MarkAllResult {
    message: string;
    count: number;
    batch_at: string | null;
}

/** Keyset cursor for the page following `last`. */
export function cursorAfter(last: Article): string {
    return `${last.sort_at},${last.id}`;
}

export const articlesApi = {
    list(options: ListArticlesOptions = {}): Promise<Article[]> {
        const params = new URLSearchParams();
        if (options.limit) params.set('limit', String(options.limit));
        if (options.cursor) params.set('cursor', options.cursor);
        if (options.unread) params.set('unread', 'true');

        if (options.excludeLater) params.set('exclude_later', 'true');
        let path = '/articles';
        if (options.favorites) path = '/articles/favorites';
        else if (options.feedId) path = `/feeds/${options.feedId}/articles`;

        const qs = params.toString();
        return apiFetch<Article[]>(qs ? `${path}?${qs}` : path);
    },

    /** The "Plus tard" queue: same order and cursor as the other lists. */
    listLater(options: Pick<ListArticlesOptions, 'limit' | 'cursor' | 'unread'> = {}): Promise<Article[]> {
        const params = new URLSearchParams();
        if (options.limit) params.set('limit', String(options.limit));
        if (options.cursor) params.set('cursor', options.cursor);
        if (options.unread) params.set('unread', 'true');
        const qs = params.toString();
        return apiFetch<Article[]>(qs ? `/articles/later?${qs}` : '/articles/later');
    },

    laterCount(): Promise<{ count: number }> {
        return apiFetch('/articles/later/count');
    },

    setLater(id: string, on: boolean, expected?: string): Promise<{ is_later: boolean; changed: boolean; later_at: string | null }> {
        const query = expected ? `?if_later_at=${encodeURIComponent(expected)}` : '';
        return apiFetch(`/articles/${id}/later${query}`, { method: on ? 'POST' : 'DELETE' });
    },

    get(id: string): Promise<ArticleDetail> {
        return apiFetch<ArticleDetail>(`/articles/${id}`);
    },

    markRead(id: string): Promise<{ is_read: boolean }> {
        return apiFetch(`/articles/${id}/read`, { method: 'POST' });
    },

    markUnread(id: string): Promise<{ is_read: boolean }> {
        return apiFetch(`/articles/${id}/read`, { method: 'DELETE' });
    },

    toggleFavorite(id: string): Promise<{ is_favorite: boolean }> {
        return apiFetch(`/articles/${id}/favorite`, { method: 'POST' });
    },

    markAllRead(feedId: string): Promise<MarkAllResult> {
        return apiFetch(`/feeds/${feedId}/read-all`, { method: 'POST' });
    },

    markAllReadGlobal(): Promise<MarkAllResult> {
        return apiFetch('/articles/read-all', { method: 'POST' });
    },

    /** Reverts a bulk mark (within 10 minutes; 410 afterwards). */
    undoMarkRead(batch_at: string): Promise<{ count: number }> {
        return apiFetch('/articles/read-all/undo', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ batch_at }),
        });
    },

    search(query: string, limit: number, offset: number, filter: 'all' | 'unread' | 'favorites', signal: AbortSignal): Promise<Article[]> {
        const params = new URLSearchParams({ q: query, limit: String(limit), offset: String(offset) });
        if (filter !== 'all') params.set(filter, 'true');
        return apiFetch<Article[]>(`/articles/search?${params}`, { signal });
    },

    summarize(id: string): Promise<{ summary: string }> {
        return apiFetch(`/articles/${id}/summarize`, { method: 'POST' });
    },
};

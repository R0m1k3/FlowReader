import { API_BASE, handleResponse, apiFetch } from './client';

export interface Feed {
    id: string;
    user_id: string;
    url: string;
    title: string;
    description?: string;
    site_url?: string;
    image_url?: string;
    last_fetched_at?: string;
    fetch_error?: string;
    created_at: string;
    updated_at: string;
    unread_count?: number;
    /** Newest article date of the feed (feed list only; null when it has none). */
    last_article_at?: string | null;
    /** Folder of the feed; null when it sits directly under "Mes flux". */
    folder_id?: string | null;
}

export interface Folder {
    id: string;
    name: string;
    position: number;
    feed_count: number;
}

/** PATCH /feeds/{id}: a missing field is left unchanged, `folder_id: null` clears it. */
export interface UpdateFeedRequest {
    title?: string;
    folder_id?: string | null;
}

export interface AddFeedRequest {
    url: string;
}

export const feedsApi = {
    list(): Promise<Feed[]> {
        return apiFetch<Feed[]>('/feeds');
    },

    async add(data: AddFeedRequest): Promise<Feed> {
        const response = await fetch(`${API_BASE}/feeds`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            credentials: 'include',
            body: JSON.stringify(data),
        });
        return handleResponse<Feed>(response);
    },

    async get(id: string): Promise<Feed> {
        const response = await fetch(`${API_BASE}/feeds/${id}`, {
            credentials: 'include',
        });
        return handleResponse<Feed>(response);
    },

    async update(id: string, data: UpdateFeedRequest): Promise<Feed> {
        const response = await fetch(`${API_BASE}/feeds/${id}`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            credentials: 'include',
            body: JSON.stringify(data),
        });
        return handleResponse<Feed>(response);
    },

    async delete(id: string): Promise<void> {
        const response = await fetch(`${API_BASE}/feeds/${id}`, {
            method: 'DELETE',
            credentials: 'include',
        });
        await handleResponse(response);
    },

    refresh(): Promise<{ message: string }> {
        return apiFetch('/feeds/refresh', { method: 'POST' });
    },

    /** Refetches one feed now; a `refresh_done` event follows when it is over. */
    refreshOne(id: string): Promise<{ message: string }> {
        return apiFetch(`/feeds/${id}/refresh`, { method: 'POST' });
    },

    async importOPML(file: File): Promise<{ imported: number; skipped: number; errors?: string[] }> {
        const formData = new FormData();
        formData.append('file', file);
        const response = await fetch(`${API_BASE}/feeds/import/opml`, {
            method: 'POST',
            credentials: 'include',
            body: formData,
        });
        return handleResponse(response);
    },
};

const json = (method: string, body: unknown): RequestInit => ({
    method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
});

/** Folders group the feeds in the sidebar (ordered by position, then name). */
export const foldersApi = {
    list(): Promise<Folder[]> {
        return apiFetch<Folder[]>('/folders');
    },

    create(name: string): Promise<Folder> {
        return apiFetch<Folder>('/folders', json('POST', { name }));
    },

    update(id: string, data: { name?: string; position?: number }): Promise<Folder> {
        return apiFetch<Folder>(`/folders/${id}`, json('PATCH', data));
    },

    async remove(id: string): Promise<void> {
        // 204: no body to parse.
        const response = await fetch(`${API_BASE}/folders/${id}`, { method: 'DELETE', credentials: 'include' });
        if (!response.ok) await handleResponse(response);
    },
};

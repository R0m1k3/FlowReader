import { useQuery } from '@tanstack/react-query';
import { articlesApi } from '../api/articles';
import { feedsApi, foldersApi } from '../api/feeds';
import type { Scope } from '../stores/uiStore';

/** The feed list (shared cache with every screen that shows counters). */
export function useFeeds() {
    return useQuery({ queryKey: ['feeds'], queryFn: () => feedsApi.list() });
}

/** The user's folders (sidebar sections, feeds page selector). */
export function useFolders() {
    return useQuery({ queryKey: ['folders'], queryFn: () => foldersApi.list() });
}

/** Size of the "Plus tard" queue (sidebar counter). */
export function useLaterCount() {
    return useQuery({ queryKey: ['articles', 'later-count'], queryFn: () => articlesApi.laterCount(), select: (r) => r.count });
}

/** Total unread articles across all feeds. */
export function useTotalUnread() {
    const { data } = useFeeds();
    return (data ?? []).reduce((n, f) => n + (f.unread_count ?? 0), 0);
}

/** Human name of what the list shows. */
export function useScopeLabel(scope: Scope) {
    const { data } = useFeeds();
    if (scope === null) return 'À lire';
    if (scope === 'favorites') return 'Favoris';
    if (scope === 'later') return 'Plus tard';
    return data?.find((f) => f.id === scope)?.title ?? 'Flux';
}

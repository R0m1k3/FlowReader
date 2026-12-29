import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { MotionConfig } from 'framer-motion';
import { articlesApi, type Article } from '../api/articles';
import { FocusCardStack } from '../components/focus/FocusCardStack';
import { FocusEmptyState } from '../components/focus/FocusEmptyState';
import { Icon } from '../components/Icon';

interface FocusPageProps {
    onExit: () => void;
}

export function FocusPage({ onExit }: FocusPageProps) {

    // Snapshot of unread articles for the session. Read/favorite updates are
    // patched into this cache entry, never refetched, so the deck stays stable.
    const { data: articles, isPending, isError, refetch } = useQuery({
        queryKey: ['articles', 'focus'],
        queryFn: () => articlesApi.list({ unread: true, excludeLater: true, limit: 100 }),
        staleTime: Infinity,
        gcTime: 0,
    });

    // Keep the original order and a fallback if a bulk refresh changes membership.
    const [initial, setInitial] = useState<Article[] | null>(null);
    if (!initial && articles) setInitial(articles);
    const byId = new Map((articles ?? []).map((a) => [a.id, a]));
    const deck = (initial ?? []).map((a) => byId.get(a.id) ?? a);

    let body: React.ReactNode;
    if (isPending) {
        body = (
            <div className="flex-1 flex items-center justify-center" role="status" aria-label="Chargement">
                <div className="w-14 h-14 border-2 border-nature/20 border-t-nature rounded-full animate-spin" />
            </div>
        );
    } else if (isError && !initial) {
        body = (
            <div role="alert" className="flex-1 flex flex-col items-center justify-center gap-4 text-center">
                <p className="font-serif text-xl text-paper-white">Impossible de charger vos articles.</p>
                <button onClick={() => refetch()} className="btn-secondary">Réessayer</button>
            </div>
        );
    } else if (deck.length === 0) {
        body = <FocusEmptyState onBack={onExit} />;
    } else {
        body = (
            <main className="flex-1 flex items-center justify-center px-4 pt-2 min-h-[550px]">
                <FocusCardStack articles={deck} onExit={onExit} />
            </main>
        );
    }

    return (
        <MotionConfig reducedMotion="user">
            <div className="fixed inset-0 z-50 bg-carbon flex flex-col overflow-y-auto animate-fade-in" role="region" aria-label="Mode Focus">
                <header className="flex items-center gap-2 px-2 sm:px-4 pt-[max(0.5rem,env(safe-area-inset-top))] pb-1 shrink-0">
                    <button onClick={onExit} className="tool-btn !text-paper-white" aria-label="Quitter le mode Focus" title="Quitter le mode Focus (Échap)">
                        <Icon name="close" size={22} strokeWidth={2} />
                    </button>
                    <h1 className="flex-1 text-center font-sans text-[15px] font-bold text-paper-white">Mode Focus</h1>
                    <span className="w-11" aria-hidden="true" />
                </header>
                {body}
            </div>
        </MotionConfig>
    );
}

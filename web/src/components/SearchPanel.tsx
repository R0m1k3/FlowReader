import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useSearchParams } from 'react-router-dom';
import { useInfiniteQuery } from '@tanstack/react-query';
import { articlesApi, type Article } from '../api/articles';
import { useUI } from '../stores/uiStore';
import { formatRelative } from '../lib/format';
import { FeedAvatar } from './FeedAvatar';
import { Icon } from './Icon';
import { summaryText } from '../lib/summary';

const PAGE_SIZE = 30;
const MAX_OFFSET = 10_000;
const RECENT_KEY = 'flowreader-recent-searches';

function loadRecent(): string[] {
    try {
        const v = JSON.parse(localStorage.getItem(RECENT_KEY) || '[]');
        return Array.isArray(v) ? v.filter((x) => typeof x === 'string').slice(0, 5) : [];
    } catch {
        return [];
    }
}

function saveRecent(q: string) {
    try {
        const next = [q, ...loadRecent().filter((x) => x.toLowerCase() !== q.toLowerCase())].slice(0, 5);
        localStorage.setItem(RECENT_KEY, JSON.stringify(next));
    } catch {
        /* storage unavailable (private mode) */
    }
}

/** Lower case without accents, one output character per input character (offsets stay valid). */
function fold(text: string) {
    let out = '';
    for (const ch of text) {
        const f = ch.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
        // Keep a 1:1 mapping with the original UTF-16 offsets.
        out += f.length === ch.length ? f : ch.toLowerCase().length === ch.length ? ch.toLowerCase() : ch;
    }
    return out;
}

/** The searched words (2 characters or more), folded, longest first. */
function searchTerms(q: string) {
    const words = fold(q).split(/[^\p{L}\p{N}]+/u).filter((w) => w.length >= 2);
    return [...new Set(words)].sort((a, b) => b.length - a.length);
}

/** [start, end) ranges of every term occurrence, merged. */
function matchRanges(text: string, terms: string[]) {
    const hay = fold(text);
    const ranges: [number, number][] = [];
    for (const t of terms) {
        for (let i = hay.indexOf(t); i >= 0; i = hay.indexOf(t, i + t.length)) ranges.push([i, i + t.length]);
    }
    ranges.sort((a, b) => a[0] - b[0]);
    const merged: [number, number][] = [];
    for (const r of ranges) {
        const last = merged[merged.length - 1];
        if (last && r[0] <= last[1]) last[1] = Math.max(last[1], r[1]);
        else merged.push([r[0], r[1]]);
    }
    return merged;
}

/** Wraps every occurrence of the searched words in <mark> (case and accents ignored). */
function Highlight({ text, terms }: { text: string; terms: string[] }) {
    const ranges = terms.length ? matchRanges(text, terms) : [];
    if (ranges.length === 0) return <>{text}</>;
    const parts: React.ReactNode[] = [];
    let at = 0;
    ranges.forEach(([start, end], i) => {
        if (start > at) parts.push(text.slice(at, start));
        parts.push(
            <mark key={i} className="bg-nature-soft text-paper-white font-semibold rounded-[3px] px-px">
                {text.slice(start, end)}
            </mark>,
        );
        at = end;
    });
    if (at < text.length) parts.push(text.slice(at));
    return <>{parts}</>;
}

/** A short excerpt centred on the first match, so the hit is visible. */
function around(text: string, terms: string[]) {
    const first = matchRanges(text, terms)[0];
    if (!first) return text.slice(0, 140);
    const [i, end0] = first;
    const start = Math.max(0, i - 50);
    const end = Math.min(text.length, end0 + 90);
    return (start > 0 ? '…' : '') + text.slice(start, end) + (end < text.length ? '…' : '');
}

type ResultFilter = 'all' | 'unread' | 'favorites';

const RESULT_FILTERS: { value: ResultFilter; label: string }[] = [
    { value: 'all', label: 'Tous' },
    { value: 'unread', label: 'Non lus' },
    { value: 'favorites', label: 'Favoris' },
];

/**
 * Full-text search over the user's articles. A centred palette on desktop
 * (⌘K, /), a full screen on phones.
 */
export function SearchPanel() {
    const setSearchOpen = useUI((s) => s.setSearchOpen);
    const setTab = useUI((s) => s.setTab);
    const [, setParams] = useSearchParams();
    const [input, setInput] = useState('');
    const [q, setQ] = useState('');
    const [recent, setRecent] = useState(loadRecent);
    const [active, setActive] = useState(0);
    const [filter, setFilter] = useState<ResultFilter>('all');
    const inputRef = useRef<HTMLInputElement>(null);
    const listRef = useRef<HTMLUListElement>(null);
    const close = () => setSearchOpen(false);

    // Debounce typing: one request per pause, not per keystroke.
    useEffect(() => {
        const t = window.setTimeout(() => {
            setQ(input.trim());
            setActive(0);
        }, 250);
        return () => window.clearTimeout(t);
    }, [input]);

    // Keyed under 'articles' so read / favorite updates are patched in.
    const waiting = input.trim() !== q;
    const { data, isFetching, isError, isFetchNextPageError, fetchNextPage, hasNextPage, refetch } = useInfiniteQuery({
        queryKey: ['articles', 'search', q, filter],
        initialPageParam: 0,
        queryFn: ({ pageParam, signal }) => articlesApi.search(q, PAGE_SIZE, pageParam, filter, signal),
        enabled: !waiting && q.length >= 2,
        getNextPageParam: (last, _pages, offset) =>
            last.length === PAGE_SIZE && offset + last.length <= MAX_OFFSET ? offset + last.length : undefined,
        staleTime: 0,
        refetchOnMount: 'always',
    });
    const limitReached = !hasNextPage && data?.pages.at(-1)?.length === PAGE_SIZE;
    const hits = useMemo(() => {
        if (waiting || !data) return [];
        const seen = new Set<string>();
        return data.pages.flat().filter((a) => {
            if (seen.has(a.id) || (filter === 'unread' && a.is_read) || (filter === 'favorites' && !a.is_favorite)) return false;
            seen.add(a.id);
            return true;
        });
    }, [waiting, data, filter]);
    const terms = useMemo(() => searchTerms(q), [q]);

    // Layout effect: its cleanup must run before a reader opened from a result
    // makes #root inert in turn.
    useLayoutEffect(() => {
        const previous = document.activeElement as HTMLElement | null;
        inputRef.current?.focus();
        const root = document.getElementById('root');
        root?.setAttribute('inert', '');
        return () => {
            root?.removeAttribute('inert');
            previous?.focus?.();
        };
    }, []);

    const open = (a: Article) => {
        if (q) {
            saveRecent(q);
            setRecent(loadRecent());
        }
        setTab('list');
        setParams(
            (p) => {
                const n = new URLSearchParams(p);
                n.set('a', a.id);
                return n;
            },
            { state: { reader: true } },
        );
        close();
    };

    const onKeyDown = (e: React.KeyboardEvent) => {
        if (e.key === 'Escape') {
            e.preventDefault();
            close();
        } else if (e.target !== inputRef.current || e.nativeEvent.isComposing) {
            return;
        } else if (e.key === 'ArrowDown' && hits.length) {
            e.preventDefault();
            setActive((i) => Math.min(hits.length - 1, i + 1));
        } else if (e.key === 'ArrowUp' && hits.length) {
            e.preventDefault();
            setActive((i) => Math.max(0, i - 1));
        } else if (e.key === 'Enter' && hits[active]) {
            e.preventDefault();
            open(hits[active]);
        }
    };

    useEffect(() => {
        listRef.current?.querySelector(`[data-i="${active}"]`)?.scrollIntoView({ block: 'nearest' });
    }, [active]);

    // Portalled out of #root, which is made inert while the panel is open.
    return createPortal(
        <div
            className="fixed inset-0 z-[60] md:flex md:items-start md:justify-center md:p-6 md:pt-[12vh] md:bg-nature-dark/45 animate-fade-in"
            onMouseDown={(e) => {
                if (e.target === e.currentTarget) close();
            }}
        >
            <div
                role="dialog"
                aria-modal="true"
                aria-label="Recherche"
                onKeyDown={onKeyDown}
                className="h-full md:h-auto md:max-h-[70vh] w-full md:max-w-2xl flex flex-col bg-carbon-light md:rounded-2xl md:border md:border-line overflow-hidden md:shadow-[var(--shadow-float)] animate-rise"
            >
                <div className="shrink-0 flex items-center gap-1.5 pl-4 pr-2 pb-2.5 pt-[max(0.625rem,env(safe-area-inset-top))] border-b border-line bg-carbon md:bg-carbon-light">
                    <div role="search" className="relative flex-1 min-w-0 flex items-center">
                        <Icon name="search" size={18} strokeWidth={1.9} className="absolute left-3 text-paper-muted" />
                        <label htmlFor="search-q" className="sr-only">Rechercher dans vos articles</label>
                        <input
                            ref={inputRef}
                            id="search-q"
                            type="search"
                            enterKeyHint="search"
                            autoComplete="off"
                            value={input}
                            onChange={(e) => setInput(e.target.value)}
                            placeholder="Rechercher dans vos articles"
                            aria-controls="search-results"
                            aria-activedescendant={hits[active] ? `search-hit-${active}` : undefined}
                            className="w-full min-h-11 pl-10 pr-3 rounded-xl border-2 border-nature bg-carbon-light text-paper-white placeholder:text-paper-muted outline-none [&::-webkit-search-cancel-button]:cursor-pointer"
                        />
                    </div>
                    <button onClick={close} className="btn-ghost !px-3 !text-nature !text-[15px] md:hidden">Annuler</button>
                    <kbd className="kbd hidden md:inline-flex mx-1">Échap</kbd>
                </div>

                <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain">
                    {input.trim().length < 2 ? (
                        recent.length > 0 ? (
                            <div>
                                <h2 className="font-sans px-5 pt-4 pb-2 text-[13px] font-semibold text-paper-muted">Recherches récentes</h2>
                                <ul role="list">
                                    {recent.map((r) => (
                                        <li key={r}>
                                            <button
                                                onClick={() => setInput(r)}
                                                className="w-full flex items-center gap-3.5 min-h-12 px-5 border-b border-line text-left text-paper-white hover:bg-carbon"
                                            >
                                                <Icon name="clock" size={18} className="text-paper-muted" />
                                                {r}
                                            </button>
                                        </li>
                                    ))}
                                </ul>
                            </div>
                        ) : (
                            <p className="px-6 py-10 text-center text-sm text-paper-muted">Cherchez un mot dans les titres et le texte de vos articles.</p>
                        )
                    ) : (
                        <>
                            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 px-5 pt-3 pb-1.5">
                                <p className="mr-auto text-[13px] font-semibold text-paper-muted" aria-live="polite">
                                    {waiting || (isFetching && !data) ? 'Recherche…' :
                                        `${hits.length}${hasNextPage || limitReached ? '+' : ''} résultat${hits.length > 1 ? 's' : ''}`}
                                </p>
                                <div className="segmented !p-0.5" role="group" aria-label="Filtrer les résultats">
                                    {RESULT_FILTERS.map((f) => (
                                        <button
                                            key={f.value}
                                            type="button"
                                            className="!min-h-8 !px-3 !text-[12px] relative before:absolute before:-inset-y-1.5 before:inset-x-0 before:content-['']"
                                            aria-pressed={filter === f.value}
                                            onClick={() => {
                                                setFilter(f.value);
                                                setActive(0);
                                            }}
                                        >
                                            {f.label}
                                        </button>
                                    ))}
                                </div>
                            </div>
                            {!waiting && isError && !isFetchNextPageError ? (
                                <div role="alert" className="px-6 py-8 text-center text-sm text-paper-muted">
                                    <p>{navigator.onLine ? 'La recherche a échoué.' : 'La recherche demande une connexion.'}</p>
                                    <button className="btn-secondary mt-3" onClick={() => refetch()}>Réessayer</button>
                                </div>
                            ) : !waiting && !isFetching && hits.length === 0 && !hasNextPage && (
                                <p className="px-6 py-8 text-center text-sm text-paper-muted" role="status">
                                    {filter === 'all' ? 'Aucun article trouvé. Essayez un autre mot.' : 'Aucun résultat avec ce filtre.'}
                                </p>
                            )}
                            <ul ref={listRef} id="search-results" role="listbox" aria-label="Résultats" className={isFetching ? 'opacity-70' : ''}>
                                {hits.map((a, i) => {
                                    const date = a.published_at || a.created_at;
                                    return (
                                        <li
                                            key={a.id}
                                            id={`search-hit-${i}`}
                                            data-i={i}
                                            role="option"
                                            aria-selected={i === active}
                                            onClick={() => open(a)}
                                            onMouseMove={() => setActive(i)}
                                            className={`flex flex-col gap-1 px-5 py-3 border-b border-line cursor-pointer ${i === active ? 'bg-select' : ''}`}
                                        >
                                            <span className="flex items-center gap-1.5 text-xs text-paper-muted">
                                                <FeedAvatar id={a.feed_id} title={a.feed_title} size={16} />
                                                <span className="font-semibold text-paper-white truncate">{a.feed_title}</span>
                                                <span aria-hidden="true">·</span>
                                                <time className="shrink-0" dateTime={date}>{formatRelative(date)}</time>
                                            </span>
                                            <span className="font-serif text-[17px] leading-snug font-semibold text-paper-white">
                                                <Highlight text={a.title} terms={terms} />
                                            </span>
                                            {(a.excerpt || a.ai_summary) && (
                                                <span className="text-sm leading-relaxed text-paper-muted line-clamp-2">
                                                    <Highlight text={around(a.excerpt || summaryText(a.ai_summary || ''), terms)} terms={terms} />
                                                </span>
                                            )}
                                        </li>
                                    );
                                })}
                            </ul>
                            {!waiting && isFetchNextPageError && (
                                <p role="alert" className="mt-4 text-center text-sm text-danger">Impossible de charger la suite.</p>
                            )}
                            {!waiting && hasNextPage && (
                                <div className="flex justify-center p-4">
                                    <button className="btn-secondary" disabled={isFetching} onClick={() => fetchNextPage()}>
                                        {isFetchNextPageError ? 'Réessayer' : 'Voir plus'}
                                    </button>
                                </div>
                            )}
                            {!waiting && limitReached && (
                                <p role="status" className="p-4 text-center text-sm text-paper-muted">Limite atteinte. Précisez votre recherche.</p>
                            )}
                        </>
                    )}
                </div>
            </div>
        </div>,
        document.body,
    );
}

import { useMemo } from 'react';
import type { Article } from '../api/articles';
import { useTotalUnread } from '../hooks/useFeeds';
import { formatDuration, formatRelative, formatWeekdayLong, readingTimeLabel } from '../lib/format';
import { FeedAvatar } from './FeedAvatar';
import { Icon } from './Icon';

interface TodayPanelProps {
    /** Articles loaded in the current list, in list order. */
    articles: Article[];
    /** The list query has more pages: the reading time is a lower bound. */
    hasMore: boolean;
    /** The current list is not "all feeds, unread only": figures describe this view. */
    partialView: boolean;
    onOpen: (article: Article) => void;
    onFocusMode: () => void;
}

/**
 * Reader pane content when no article is open (desktop list view): the day,
 * the unread backlog and where to start. Built from already-loaded data only.
 */
export function TodayPanel({ articles, hasMore, partialView, onOpen, onFocusMode }: TodayPanelProps) {
    // Same cache as the sidebar: every feed, whatever the current scope.
    const unread = useTotalUnread();
    const candidates = useMemo(() => articles.filter((a) => !a.is_read), [articles]);
    const minutes = useMemo(() => candidates.reduce((n, a) => n + Math.max(1, a.reading_time ?? 1), 0), [candidates]);
    const picks = candidates.slice(0, 3);
    const inView = partialView ? ' dans cette vue' : '';

    return (
        <div className="h-full overflow-y-auto">
            <div className="min-h-full max-w-[600px] mx-auto px-10 pt-[88px] pb-10 flex flex-col">
                <p className="text-xs font-semibold uppercase tracking-[0.06em] text-paper-muted">{formatWeekdayLong()}</p>
                <h2 className="mt-2 font-serif text-[32px] font-semibold leading-[1.1] tracking-[-0.015em]">Aujourd’hui</h2>
                <p className="mt-2 text-[15px] text-paper-muted">
                    {unread === 0 ? 'Aucun article non lu' : `${unread} article${unread > 1 ? 's' : ''} non lu${unread > 1 ? 's' : ''}`}
                    {candidates.length > 0 && ` · ${hasMore ? 'au moins' : 'environ'} ${formatDuration(minutes)} de lecture${inView}`}
                </p>

                {picks.length > 0 && (
                    <section className="mt-9" aria-labelledby="today-picks">
                        <h3 id="today-picks" className="font-sans text-xs font-semibold uppercase tracking-[0.06em] text-paper-muted pb-2.5 border-b border-line">
                            À lire en premier{inView}
                        </h3>
                        <ul role="list">
                            {picks.map((a) => {
                                const date = a.published_at || a.created_at;
                                return (
                                    <li key={a.id}>
                                        <button
                                            type="button"
                                            onClick={() => onOpen(a)}
                                            className="w-full text-left grid grid-cols-[minmax(0,1fr)_auto] gap-x-5 gap-y-1 items-center px-1 py-4 border-b border-line hover:bg-carbon transition-colors focus-visible:outline-offset-[-2px]"
                                        >
                                            <span className="flex items-center gap-1.5 min-w-0 text-[13px] text-paper-muted whitespace-nowrap">
                                                <FeedAvatar id={a.feed_id} title={a.feed_title} size={16} />
                                                <span className="font-semibold text-paper-white truncate">{a.feed_title || 'Journal'}</span>
                                                <span aria-hidden="true">·</span>
                                                <time dateTime={date} className="shrink-0">{formatRelative(date)}</time>
                                            </span>
                                            <span className="col-start-1 font-serif text-[19px] font-semibold leading-[1.3] tracking-[-0.005em] text-paper-white text-pretty">
                                                {a.title}
                                            </span>
                                            <span className="col-start-2 row-start-1 row-span-2 flex items-center gap-1.5 text-[13px] text-paper-muted whitespace-nowrap">
                                                <Icon name="clock" size={15} />
                                                {readingTimeLabel(a.reading_time)}
                                            </span>
                                        </button>
                                    </li>
                                );
                            })}
                        </ul>
                    </section>
                )}

                <div className="mt-7 flex flex-wrap items-center gap-4">
                    <button type="button" className="btn-primary !min-h-12 !px-6 !text-[15px]" disabled={!candidates[0]} onClick={() => candidates[0] && onOpen(candidates[0])}>
                        <Icon name="book" size={18} />
                        Commencer la lecture
                    </button>
                    <button type="button" className="btn-ghost !text-nature !font-semibold" onClick={onFocusMode}>
                        Passer en Mode Focus
                    </button>
                </div>

                <p className="mt-auto pt-12 flex flex-wrap items-center gap-x-2 gap-y-2 text-[13px] text-paper-muted">
                    <kbd className="kbd">j</kbd>
                    <kbd className="kbd">k</kbd>
                    <span className="mr-3">parcourir la liste</span>
                    <kbd className="kbd">o</kbd>
                    <span>ouvrir l’article</span>
                </p>
            </div>
        </div>
    );
}

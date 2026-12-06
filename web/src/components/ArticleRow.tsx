import { memo, useState } from 'react';
import { useSwipeable } from 'react-swipeable';
import type { Article } from '../api/articles';
import { usePrefetchOnHover } from '../hooks/useArticleActions';
import { formatRelative, readingTimeLabel } from '../lib/format';
import { FeedAvatar } from './FeedAvatar';
import { FeedCoverFallback } from './FeedCoverFallback';
import { Icon } from './Icon';
import { summaryText } from '../lib/summary';

interface ArticleRowProps {
    article: Article;
    /** Position in the list, used by keyboard navigation (j/k). */
    index: number;
    /** Open in the reader pane right now. */
    selected?: boolean;
    onOpen: (article: Article) => void;
    onToggleRead: (article: Article) => void;
    onToggleFavorite: (article: Article) => void;
    /** "Plus tard" queue; the button is hidden without it. */
    onToggleLater?: (article: Article) => void;
}

const SWIPE_MAX = 112;
const SWIPE_TRIGGER = 88;

/** 56×42 thumbnail. None without an image; the feed cover when the image fails. */
function Thumb({ article }: { article: Article }) {
    const [failed, setFailed] = useState(false);
    const [loaded, setLoaded] = useState(false);
    if (!article.image_url) return null;
    const box = `shrink-0 mt-[22px] w-[var(--thumb-w)] h-[var(--thumb-h)] rounded-[10px] overflow-hidden bg-carbon-dark ${article.is_read ? 'opacity-70' : ''}`;
    if (failed) {
        return <FeedCoverFallback variant="thumb" feedId={article.feed_id} feedTitle={article.feed_title} title={article.title} className={box} />;
    }
    return (
        <span className={box}>
            <img
                src={article.image_url}
                alt=""
                loading="lazy"
                decoding="async"
                referrerPolicy="no-referrer"
                width={112}
                height={84}
                className={`w-full h-full object-cover transition-opacity duration-300 ${loaded ? 'opacity-100' : 'opacity-0'}`}
                onLoad={() => setLoaded(true)}
                onError={() => setFailed(true)}
            />
        </span>
    );
}

/**
 * One dense article row (≤ 120 px): source line, two-line title, one-line
 * excerpt (desktop), meta line and a 56×42 thumbnail.
 * Touch swipe → marks read / unread, ← toggles favorite; the action shows
 * behind the row while dragging.
 */
function ArticleRowImpl({ article, index, selected, onOpen, onToggleRead, onToggleFavorite, onToggleLater }: ArticleRowProps) {
    const [offset, setOffset] = useState(0);
    const prefetch = usePrefetchOnHover(article);

    const swipe = useSwipeable({
        onSwiping: (e) => {
            if (e.dir === 'Left' || e.dir === 'Right') setOffset(Math.max(-SWIPE_MAX, Math.min(SWIPE_MAX, e.deltaX)));
        },
        onSwiped: (e) => {
            if (e.deltaX > SWIPE_TRIGGER) onToggleRead(article);
            else if (e.deltaX < -SWIPE_TRIGGER) onToggleFavorite(article);
            setOffset(0);
        },
        trackMouse: false,
        delta: 24,
        preventScrollOnSwipe: false,
    });

    const unread = !article.is_read;
    const date = article.published_at || article.created_at;
    const armed = Math.abs(offset) > SWIPE_TRIGGER;
    const excerpt = article.ai_summary ? summaryText(article.ai_summary) : article.excerpt?.trim();

    return (
        <div className="relative cv-row border-b border-line overflow-hidden" data-index={index}>
            {/* Action revealed behind the row while swiping */}
            {offset !== 0 && (
                <div
                    aria-hidden="true"
                    className={`absolute inset-0 flex items-center px-6 text-xs font-bold ${
                        offset > 0 ? 'justify-start bg-nature text-on-nature' : 'justify-end bg-earth text-on-earth'
                    }`}
                >
                    <span className={`flex flex-col items-center gap-1 transition-transform ${armed ? 'scale-110' : 'scale-90 opacity-80'}`}>
                        <Icon name={offset > 0 ? 'check' : 'star'} size={24} strokeWidth={2.2} filled={offset < 0 && !article.is_favorite} />
                        {offset > 0 ? (article.is_read ? 'Non lu' : 'Lu') : article.is_favorite ? 'Retirer' : 'Favori'}
                    </span>
                </div>
            )}

            <article
                {...swipe}
                {...prefetch}
                className={`group relative flex items-start gap-3.5 pl-[30px] pr-4 py-[var(--row-py)] transition-colors ${
                    selected ? 'bg-select' : 'bg-carbon-light hover:bg-carbon focus-within:bg-carbon'
                }`}
                style={{
                    transform: offset ? `translateX(${offset}px)` : undefined,
                    transition: offset ? 'none' : 'transform 0.3s cubic-bezier(0.2,0.8,0.2,1), background-color 0.15s',
                }}
            >
                {selected && <span aria-hidden="true" className="absolute left-0 inset-y-0 w-[3px] bg-nature" />}
                {/* Unread dot, centred on the first title line (8 + 16 + 2 + (21.76 - 8) / 2) */}
                {unread && <span aria-hidden="true" className="absolute left-[13px] top-[33px] w-2 h-2 rounded-full bg-nature" />}

                <div className="flex-1 min-w-0 flex flex-col">
                    <p className="flex items-center gap-1.5 h-4 text-[13px] leading-4 text-paper-muted min-w-0 whitespace-nowrap">
                        <FeedAvatar id={article.feed_id} title={article.feed_title} size={16} />
                        <span className="font-semibold text-paper-white truncate">{article.feed_title || 'Journal'}</span>
                        <span aria-hidden="true">·</span>
                        <time dateTime={date} className="shrink-0">{formatRelative(date)}</time>
                    </p>

                    <h2
                        className={`mt-0.5 font-serif text-[17px] leading-[1.28] tracking-[-0.005em] text-pretty ${
                            unread ? 'font-semibold text-paper-white' : 'font-medium text-paper-muted'
                        }`}
                    >
                        {/* Stretched button: the whole row opens the article and is keyboard-focusable.
                            The clamp sits on the inner span: a button is an atomic inline-block, so a
                            clamp on the heading would never cut the text inside it. */}
                        <button
                            type="button"
                            onClick={() => onOpen(article)}
                            aria-current={selected || undefined}
                            className="block w-full text-left after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-ring focus-visible:after:ring-inset"
                        >
                            {unread && <span className="sr-only">Non lu : </span>}
                            <span className="clamp-title">{article.title}</span>
                        </button>
                    </h2>

                    {excerpt && <p className="hidden md:block mt-0.5 text-[13px] leading-[17px] text-paper-muted clamp-excerpt">{excerpt}</p>}

                    <p className="mt-1 flex items-center gap-2.5 h-[18px] text-xs text-paper-muted whitespace-nowrap overflow-hidden">
                        {article.ai_summary && (
                            <span className="chip !h-[18px] !py-0 !px-2 !text-[11px] !gap-1">
                                <Icon name="sparkle" size={12} strokeWidth={2} />
                                Résumé IA
                            </span>
                        )}
                        <span>{readingTimeLabel(article.reading_time)}</span>
                        {article.later_at && (
                            <Icon name="clock" size={14} className="text-nature md:group-hover:invisible md:group-focus-within:invisible" label="Plus tard" />
                        )}
                        {article.is_favorite && (
                            <Icon name="star" size={14} filled className="text-earth md:group-hover:invisible md:group-focus-within:invisible" label="Favori" />
                        )}
                    </p>
                </div>

                <Thumb article={article} />

                {/* Desktop quick actions, shown on hover / keyboard focus */}
                <div className="hidden md:flex absolute right-2 bottom-0.5 z-10 items-center gap-0.5 opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 transition-opacity bg-carbon rounded-xl">
                    <button
                        onClick={() => onToggleRead(article)}
                        className="tool-btn hover:!text-nature"
                        title={article.is_read ? 'Marquer comme non lu (m)' : 'Marquer comme lu (m)'}
                        aria-label={article.is_read ? 'Marquer comme non lu' : 'Marquer comme lu'}
                    >
                        <Icon name="check" size={17} />
                    </button>
                    {onToggleLater && (
                        <button
                            onClick={() => onToggleLater(article)}
                            className={`tool-btn ${article.later_at ? '!text-nature' : 'hover:!text-nature'}`}
                            title={article.later_at ? 'Retirer de « Plus tard »' : 'Garder pour plus tard'}
                            aria-label="Plus tard"
                            aria-pressed={!!article.later_at}
                        >
                            <Icon name="clock" size={17} strokeWidth={article.later_at ? 2.4 : 1.8} />
                        </button>
                    )}
                    <button
                        onClick={() => onToggleFavorite(article)}
                        className={`tool-btn ${article.is_favorite ? '!text-earth' : 'hover:!text-nature'}`}
                        title={article.is_favorite ? 'Retirer des favoris (s)' : 'Ajouter aux favoris (s)'}
                        aria-label="Favori"
                        aria-pressed={article.is_favorite}
                    >
                        <Icon name="star" size={17} filled={article.is_favorite} />
                    </button>
                </div>
            </article>
        </div>
    );
}

/** Memoised: a row re-renders only when its own article or selection changes. */
export const ArticleRow = memo(ArticleRowImpl);

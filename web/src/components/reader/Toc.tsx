import { useEffect, useLayoutEffect, useState } from 'react';
import { prefersReducedMotion } from '../../hooks/useIsMobile';
import { tocId, type TocEntry } from './tocEntries';

/** Room left above a heading reached from the table of contents (sticky toolbar). */
const SCROLL_MARGIN = '84px';

interface TocProps {
    entries: TocEntry[];
    /** The rendered article body, whose headings receive the entries' ids. */
    contentRef: React.RefObject<HTMLElement | null>;
    /** The reader's scroll container (the observer's root). */
    scrollRef: React.RefObject<HTMLElement | null>;
    /** "~3 min restantes", repeated under the list. */
    remaining?: string;
    /** Breakpoint classes showing the list: it is only shown where the reader keeps it a column. */
    visibility?: string;
}

/**
 * Table of contents of the article (wide screens only). The active entry is
 * the last heading that crossed the upper third of the reader.
 */
export function Toc({ entries, contentRef, scrollRef, remaining, visibility = 'hidden xl:block' }: TocProps) {
    const [active, setActive] = useState<string | null>(entries[0]?.id ?? null);

    // Same numbering as tocEntries(): every h2/h3 in document order.
    useLayoutEffect(() => {
        contentRef.current?.querySelectorAll<HTMLElement>('h2, h3').forEach((h, n) => {
            h.id = tocId(n);
            h.style.scrollMarginTop = SCROLL_MARGIN;
        });
    }, [contentRef, entries]);

    useEffect(() => {
        const root = scrollRef.current;
        if (!root || entries.length === 0) return;
        const ids = entries.map((e) => e.id);
        const headings = ids.map((id) => document.getElementById(id)).filter((h): h is HTMLElement => !!h);
        const observer = new IntersectionObserver(
            (records) => {
                for (const r of records) {
                    const i = ids.indexOf(r.target.id);
                    if (r.isIntersecting) {
                        setActive(r.target.id);
                    } else if (r.rootBounds && r.boundingClientRect.top > r.rootBounds.bottom && i > 0) {
                        // Scrolling back up: the heading left downwards, the previous section is current.
                        setActive(ids[i - 1]);
                    }
                }
            },
            // The observed band is the top third of the reader, below the toolbar.
            { root, rootMargin: '-72px 0px -66% 0px', threshold: 0 },
        );
        headings.forEach((h) => observer.observe(h));
        return () => observer.disconnect();
    }, [entries, scrollRef]);

    if (entries.length === 0) return null;

    return (
        <nav aria-label="Sommaire" className={`${visibility} sticky top-[84px] self-start mt-10 max-h-[calc(100vh-120px)] overflow-y-auto font-sans text-[13px] leading-snug text-paper-muted`}>
            <h2 className="font-sans mb-2.5 text-xs font-semibold uppercase tracking-[0.06em] text-paper-muted">Sommaire</h2>
            <ol className="border-l border-line">
                {entries.map((e) => {
                    const on = e.id === active;
                    return (
                        <li key={e.id}>
                            <a
                                href={`#${e.id}`}
                                aria-current={on ? 'location' : undefined}
                                onClick={(ev) => {
                                    // The URL holds the reader state (?a=): no hash change.
                                    ev.preventDefault();
                                    const target = document.getElementById(e.id);
                                    target?.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'start' });
                                    setActive(e.id);
                                }}
                                className={`flex items-center min-h-11 -ml-px py-1.5 pr-1 border-l-2 transition-colors ${e.level === 3 ? 'pl-7' : 'pl-3.5'} ${
                                    on ? 'border-nature text-nature font-semibold' : 'border-transparent hover:text-paper-white'
                                }`}
                            >
                                {e.text}
                            </a>
                        </li>
                    );
                })}
            </ol>
            {remaining && <p className="mt-4 pl-3.5 text-xs">{remaining}</p>}
        </nav>
    );
}

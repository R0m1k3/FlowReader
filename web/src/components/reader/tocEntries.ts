export interface TocEntry {
    id: string;
    text: string;
    level: 2 | 3;
}

/** Client-side id of the n-th h2/h3 of the article body (the sanitiser strips ids). */
export const tocId = (n: number) => `toc-${n}`;

/**
 * The h2/h3 headings of the sanitised article HTML, in document order. Parsed
 * from the string (DOMParser never runs scripts), so it is pure and memoisable;
 * <Toc> gives the rendered headings the same ids.
 */
export function tocEntries(html: string): TocEntry[] {
    if (!html) return [];
    const doc = new DOMParser().parseFromString(`<body>${html}</body>`, 'text/html');
    const entries: TocEntry[] = [];
    doc.body.querySelectorAll('h2, h3').forEach((h, n) => {
        const text = (h.textContent ?? '').replace(/\s+/g, ' ').trim();
        if (text) entries.push({ id: tocId(n), text, level: h.tagName === 'H3' ? 3 : 2 });
    });
    return entries;
}

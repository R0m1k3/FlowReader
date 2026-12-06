export type SuggestedCategory = 'Actualités' | 'Tech' | 'Médias' | 'Entreprise';

export interface SuggestedFeed {
    name: string;
    category: SuggestedCategory;
    url: string;
}

/**
 * Feeds offered on first launch (static: no endpoint, works offline).
 * URLs checked on 2026-12-06; do not add unverified ones.
 */
export const SUGGESTED_FEEDS: readonly SuggestedFeed[] = [
    { name: 'Le Monde', category: 'Actualités', url: 'https://www.lemonde.fr/rss/une.xml' },
    { name: 'France Info', category: 'Actualités', url: 'https://www.francetvinfo.fr/titres.rss' },
    { name: 'Numerama', category: 'Tech', url: 'https://www.numerama.com/feed/' },
    { name: 'Next', category: 'Tech', url: 'https://next.ink/feed/' },
    { name: 'Korben', category: 'Tech', url: 'https://korben.info/feed' },
    { name: 'Frandroid', category: 'Tech', url: 'https://www.frandroid.com/feed' },
    { name: 'Journal du Geek', category: 'Tech', url: 'https://www.journaldugeek.com/feed/' },
    { name: 'Blog du Modérateur', category: 'Médias', url: 'https://www.blogdumoderateur.com/feed/' },
    { name: 'Siècle Digital', category: 'Médias', url: 'https://siecledigital.fr/feed/' },
    { name: 'Maddyness', category: 'Entreprise', url: 'https://www.maddyness.com/feed/' },
];

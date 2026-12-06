import { useRef, useState } from 'react';
import { useAuthStore } from '../stores/authStore';
import { usePrefs, type ThemePref } from '../stores/prefsStore';
import { useUI } from '../stores/uiStore';
import { useFeeds, useFolders, useLaterCount, useTotalUnread } from '../hooks/useFeeds';
import { useLogout } from '../hooks/useLogout';
import { onMenuKeyDown, useDismiss } from '../hooks/useDismiss';
import { Icon } from './Icon';
import { FeedAvatar } from './FeedAvatar';
import { feedHealth } from '../lib/feedHealth';
import type { Feed } from '../api/feeds';

const THEMES: { value: ThemePref; label: string }[] = [
    { value: 'light', label: 'Clair' },
    { value: 'sepia', label: 'Sépia' },
    { value: 'dark', label: 'Sombre' },
    { value: 'system', label: 'Auto' },
];

/** "michael.dupont@…" → "MD", "michael@…" → "M". */
function initials(email?: string) {
    const parts = (email ?? '').split('@')[0].split(/[._-]+/).filter(Boolean);
    return parts.slice(0, 2).map((p) => p.charAt(0).toUpperCase()).join('') || '?';
}

/** Left / right arrows move between the buttons of a segmented control. */
function onSegmentKeyDown(e: React.KeyboardEvent<HTMLElement>) {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    const items = Array.from(e.currentTarget.querySelectorAll<HTMLElement>('button'));
    const i = items.indexOf(document.activeElement as HTMLElement);
    if (i < 0) return;
    e.preventDefault();
    items[(i + (e.key === 'ArrowRight' ? 1 : -1) + items.length) % items.length].focus();
}

function isDarkNow(theme: string) {
    return theme === 'dark' || (theme === 'system' && document.documentElement.classList.contains('dark'));
}

/**
 * Feed navigation: always visible on desktop, a drawer on tablets.
 * Mobile uses the "Flux" tab instead (FeedsPage).
 */
export function Sidebar() {
    const { data: feeds } = useFeeds();
    const totalUnread = useTotalUnread();
    const { data: folders } = useFolders();
    const { data: laterCount = 0 } = useLaterCount();
    const [collapsed, setCollapsed] = useState<Set<string>>(() => new Set());
    const scope = useUI((s) => s.scope);
    const tab = useUI((s) => s.tab);
    const setScope = useUI((s) => s.setScope);
    const setTab = useUI((s) => s.setTab);
    const setFocusOpen = useUI((s) => s.setFocusOpen);
    const setSearchOpen = useUI((s) => s.setSearchOpen);
    const openDialog = useUI((s) => s.openDialog);
    const user = useAuthStore((s) => s.user);
    const theme = usePrefs((s) => s.theme);
    const setTheme = usePrefs((s) => s.setTheme);
    const logout = useLogout();

    const [menuOpen, setMenuOpen] = useState(false);
    const menuBtn = useRef<HTMLButtonElement>(null);
    const menuPanel = useRef<HTMLDivElement>(null);
    const closeMenu = () => {
        setMenuOpen(false);
        menuBtn.current?.focus();
    };
    useDismiss(menuOpen, closeMenu, [menuBtn, menuPanel]);

    const dark = isDarkNow(theme);
    // The current view is only highlighted while the list is shown.
    const current = (s: typeof scope) => (tab === 'list' && scope === s ? 'page' : undefined);
    // Feeds in a folder are listed under it in "Dossiers"; the others stay in "Mes flux".
    const folderIds = new Set((folders ?? []).map((d) => d.id));
    const loose = (feeds ?? []).filter((f) => !f.folder_id || !folderIds.has(f.folder_id));
    const inFolder = (id: string) => (feeds ?? []).filter((f) => f.folder_id === id);
    const toggleFolder = (id: string) =>
        setCollapsed((c) => {
            const next = new Set(c);
            if (next.has(id)) next.delete(id);
            else next.add(id);
            return next;
        });

    const feedItem = (f: Feed) => {
        const health = feedHealth(f);
        return (
            <li key={f.id}>
                <button
                    className="nav-item !min-h-9 !gap-2.5"
                    aria-current={current(f.id)}
                    onClick={() => setScope(f.id)}
                    title={
                        health === 'error'
                            ? `${f.title} — ne se met plus à jour : ${f.fetch_error}`
                            : health === 'silent'
                              ? `${f.title} — aucun article depuis 30 jours`
                              : undefined
                    }
                >
                    <span className="relative flex shrink-0">
                        <FeedAvatar id={f.id} title={f.title} />
                        {health !== 'ok' && (
                            <span
                                aria-hidden="true"
                                className={`absolute -right-1 -bottom-1 w-2.5 h-2.5 rounded-full ring-2 ring-carbon ${
                                    health === 'error' ? 'bg-danger' : 'bg-paper-muted'
                                }`}
                            />
                        )}
                    </span>
                    <span className="flex-1 min-w-0 truncate">
                        {f.title}
                        {health === 'error' && <span className="sr-only"> (ne se met plus à jour)</span>}
                        {health === 'silent' && <span className="sr-only"> (aucun article récent)</span>}
                    </span>
                    {(f.unread_count ?? 0) > 0 && (
                        <span className="text-xs text-paper-muted tabular-nums">
                            {f.unread_count}
                            <span className="sr-only"> non lus</span>
                        </span>
                    )}
                </button>
            </li>
        );
    };

    const menuItem = 'w-full text-left flex items-center px-3 min-h-11 rounded-lg text-sm text-paper-white hover:bg-carbon-dark focus-visible:bg-carbon-dark outline-none';

    return (
        <nav aria-label="Navigation principale" className="h-full flex flex-col gap-5 px-3.5 pt-5 pb-3 overflow-y-auto overscroll-contain">
            <div className="flex items-center gap-2.5 px-2">
                <span aria-hidden="true" className="w-[30px] h-[30px] rounded-[9px] bg-nature text-on-nature flex items-center justify-center font-serif font-bold text-[19px] leading-none">F</span>
                <span className="font-serif text-[21px] font-semibold tracking-tight text-paper-white">FlowReader</span>
            </div>

            <button
                onClick={() => setSearchOpen(true)}
                className="flex items-center gap-2.5 min-h-11 px-3 rounded-xl border border-line bg-carbon-light text-paper-muted text-sm text-left hover:text-paper-white transition-colors"
                title="Rechercher (⌘K ou /)"
            >
                <Icon name="search" size={18} />
                <span className="flex-1">Rechercher</span>
                <kbd className="kbd !h-5 !text-[11px] !bg-carbon !shadow-none text-paper-muted">⌘K</kbd>
            </button>

            <div className="flex flex-col gap-1">
                <h2 aria-hidden="true" className="font-sans pl-2.5 text-xs font-semibold text-paper-muted">Vues</h2>
                <ul role="list" aria-label="Vues" className="flex flex-col gap-0.5">
                    <li>
                        <button className="nav-item" aria-current={current(null)} onClick={() => setScope(null)}>
                            <Icon name="inbox" size={18} className="text-nature" />
                            <span className="flex-1">À lire</span>
                            {totalUnread > 0 && (
                                <span className="text-xs font-semibold text-nature tabular-nums">
                                    {totalUnread}
                                    <span className="sr-only"> non lus</span>
                                </span>
                            )}
                        </button>
                    </li>
                    <li>
                        <button className="nav-item" aria-current={current('favorites')} onClick={() => setScope('favorites')}>
                            <Icon name="star" size={18} className="text-paper-muted" />
                            <span className="flex-1">Favoris</span>
                        </button>
                    </li>
                    <li>
                        <button className="nav-item" aria-current={current('later')} onClick={() => setScope('later')}>
                            <Icon name="clock" size={18} className="text-paper-muted" />
                            <span className="flex-1">Plus tard</span>
                            {laterCount > 0 && (
                                <span className="text-xs text-paper-muted tabular-nums">
                                    {laterCount}
                                    <span className="sr-only"> en attente</span>
                                </span>
                            )}
                        </button>
                    </li>
                    <li>
                        <button className="nav-item" onClick={() => setFocusOpen(true)} title="Trier les non lus un par un">
                            <Icon name="bolt" size={18} className="text-paper-muted" />
                            <span className="flex-1">Mode Focus</span>
                        </button>
                    </li>
                </ul>
            </div>

            {(folders?.length ?? 0) > 0 && (
                <div className="flex flex-col gap-1">
                    <h2 id="folders-label" className="font-sans pl-2.5 text-xs font-semibold text-paper-muted">Dossiers</h2>
                    <ul role="list" aria-labelledby="folders-label" className="flex flex-col gap-px">
                        {(folders ?? []).map((d) => {
                            const open = !collapsed.has(d.id);
                            const items = inFolder(d.id);
                            const unread = items.reduce((n, f) => n + (f.unread_count ?? 0), 0);
                            return (
                                <li key={d.id}>
                                    <button
                                        className="nav-item !min-h-9 !gap-2"
                                        aria-expanded={open}
                                        aria-controls={`folder-${d.id}`}
                                        onClick={() => toggleFolder(d.id)}
                                    >
                                        <Icon name={open ? 'chevronDown' : 'chevronRight'} size={16} className="shrink-0 text-paper-muted" />
                                        <span className="flex-1 min-w-0 truncate font-semibold">{d.name}</span>
                                        {unread > 0 && (
                                            <span className="text-xs text-paper-muted tabular-nums">
                                                {unread}
                                                <span className="sr-only"> non lus</span>
                                            </span>
                                        )}
                                    </button>
                                    {open && (
                                        <ul id={`folder-${d.id}`} role="list" className="flex flex-col gap-px pl-3">
                                            {items.length === 0 ? (
                                                <li className="pl-2.5 py-1.5 text-xs text-paper-muted">Dossier vide</li>
                                            ) : (
                                                items.map(feedItem)
                                            )}
                                        </ul>
                                    )}
                                </li>
                            );
                        })}
                    </ul>
                </div>
            )}

            <div className="flex flex-col gap-1 min-h-0">
                <div className="flex items-center justify-between pl-2.5">
                    <h2 className="font-sans text-xs font-semibold">
                        <button
                            onClick={() => setTab('feeds')}
                            aria-current={tab === 'feeds' ? 'page' : undefined}
                            className="inline-flex items-center min-h-11 pr-2 rounded-lg text-paper-muted hover:text-nature aria-[current=page]:text-nature transition-colors"
                            title="Gérer mes flux"
                        >
                            Mes flux
                        </button>
                    </h2>
                    <button onClick={() => openDialog('add')} className="tool-btn !text-nature" aria-label="Ajouter un flux" title="Ajouter un flux">
                        <Icon name="plus" size={18} strokeWidth={2} />
                    </button>
                </div>
                {feeds && feeds.length === 0 && (
                    <p className="px-2.5 text-sm text-paper-muted">Aucun flux pour l’instant. Ajoutez-en un avec +.</p>
                )}
                <ul role="list" className="flex flex-col gap-px">
                    {loose.map(feedItem)}
                </ul>
            </div>

            <div className="relative mt-auto -mx-3.5 -mb-3 px-3 py-2.5 border-t border-line flex items-center gap-1">
                <div className="flex-1 min-w-0">
                    <button
                        ref={menuBtn}
                        onClick={() => setMenuOpen((o) => !o)}
                        className="w-full flex items-center gap-2 h-[52px] px-2 rounded-xl text-left hover:bg-carbon-dark aria-expanded:bg-carbon-dark transition-colors"
                        aria-haspopup="menu"
                        aria-expanded={menuOpen}
                        title={user?.email ? `${user.email} · Apparence et flux` : 'Apparence et flux'}
                    >
                        <span aria-hidden="true" className="w-8 h-8 shrink-0 rounded-full bg-nature-soft text-nature flex items-center justify-center text-xs font-bold">
                            {initials(user?.email)}
                        </span>
                        {/* Two single lines, truncated: the row height never changes. */}
                        <span className="flex-1 min-w-0">
                            <span className="block truncate text-[13px] leading-[18px] text-paper-white">{user?.email}</span>
                            <span className="block truncate text-xs leading-4 text-paper-muted">Apparence et flux</span>
                        </span>
                        <Icon name="chevronUp" size={16} className="shrink-0 text-paper-muted" />
                    </button>
                    {menuOpen && (
                        <div ref={menuPanel} className="absolute left-3 right-3 bottom-full mb-1 z-50 surface-card p-1.5 animate-fade-in">
                            <div className="px-1.5 pt-1.5 pb-2">
                                <p id="appearance-label" className="mb-1.5 text-xs font-semibold text-paper-muted">Apparence</p>
                                {/* Content-sized options share the spare width, so long labels
                                    ("Sombre") keep the same breathing room as short ones. */}
                                <div className="segmented w-full !gap-1" role="group" aria-labelledby="appearance-label" onKeyDown={onSegmentKeyDown}>
                                    {THEMES.map((t) => (
                                        <button
                                            key={t.value}
                                            type="button"
                                            className="flex-auto !px-1.5 !text-[12px]"
                                            aria-pressed={theme === t.value}
                                            autoFocus={theme === t.value}
                                            onClick={() => setTheme(t.value)}
                                        >
                                            {t.label}
                                        </button>
                                    ))}
                                </div>
                            </div>
                            <div className="my-1 border-t border-line" role="separator" />
                            <div role="menu" aria-label="Options" onKeyDown={onMenuKeyDown}>
                                <button role="menuitem" className={menuItem} onClick={() => { setMenuOpen(false); setTab('feeds'); }}>
                                    Gérer mes flux
                                </button>
                                <a role="menuitem" href="/api/v1/feeds/export/opml" className={menuItem} onClick={() => setMenuOpen(false)}>
                                    Exporter mes flux (OPML)
                                </a>
                                <button role="menuitem" className={menuItem} onClick={() => { setMenuOpen(false); openDialog('help'); }}>
                                    Raccourcis clavier
                                </button>
                                <div className="my-1 border-t border-line" role="separator" />
                                <button role="menuitem" className={`${menuItem} !text-danger hover:!bg-danger/10`} onClick={() => logout.mutate()}>
                                    Se déconnecter
                                </button>
                            </div>
                        </div>
                    )}
                </div>
                <button
                    onClick={() => setTheme(dark ? 'light' : 'dark')}
                    className="tool-btn"
                    aria-label={dark ? 'Passer en mode clair' : 'Passer en mode sombre'}
                    title={dark ? 'Mode clair' : 'Mode sombre'}
                >
                    <Icon name={dark ? 'sun' : 'moon'} size={18} />
                </button>
            </div>
        </nav>
    );
}

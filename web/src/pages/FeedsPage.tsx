import { Fragment, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { feedsApi, foldersApi, type Feed } from '../api/feeds';
import { ApiError, articlesApi } from '../api/articles';
import { usePrefs, type ThemePref } from '../stores/prefsStore';
import { useUI } from '../stores/uiStore';
import { useAuthStore } from '../stores/authStore';
import { useFeeds, useFolders, useLaterCount, useTotalUnread } from '../hooks/useFeeds';
import { useLogout } from '../hooks/useLogout';
import { Icon, type IconName } from '../components/Icon';
import { FeedAvatar } from '../components/FeedAvatar';
import { formatRelative } from '../lib/format';
import { feedHealth, type FeedHealth } from '../lib/feedHealth';

const THEMES: { value: ThemePref; label: string }[] = [
    { value: 'light', label: 'Clair' },
    { value: 'sepia', label: 'Sépia' },
    { value: 'dark', label: 'Sombre' },
    { value: 'system', label: 'Auto' },
];

const group = 'rounded-2xl bg-carbon-light border border-line overflow-hidden divide-y divide-line';
const rowBtn = 'w-full flex items-center gap-3.5 min-h-[52px] px-3.5 text-left text-[15px] text-paper-white active:bg-carbon-dark';

// Tailwind's lg breakpoint: from here the management table has room.
const wideQuery = '(min-width: 1024px)';

function subscribeWide(cb: () => void) {
    const media = window.matchMedia(wideQuery);
    media.addEventListener('change', cb);
    return () => media.removeEventListener('change', cb);
}

function useIsWide() {
    return useSyncExternalStore(subscribeWide, () => window.matchMedia(wideQuery).matches, () => false);
}

/**
 * Feeds page. Desktop (≥1024px): the management screen. Smaller screens: the
 * "Flux" tab (views, subscriptions, theme, actions), which opens the same
 * management screen in a single column.
 */
export function FeedsPage() {
    const wide = useIsWide();
    const [managing, setManaging] = useState(false);
    if (wide) return <FeedsManager wide />;
    if (managing) return <FeedsManager wide={false} onBack={() => setManaging(false)} />;
    return <FeedsOverview onManage={() => setManaging(true)} />;
}

/** "Flux" tab on phones and tablets: views, subscriptions and account actions. */
function FeedsOverview({ onManage }: { onManage: () => void }) {
    const { data: feeds, isPending } = useFeeds();
    const unread = useTotalUnread();
    const setScope = useUI((s) => s.setScope);
    const openDialog = useUI((s) => s.openDialog);
    const theme = usePrefs((s) => s.theme);
    const setTheme = usePrefs((s) => s.setTheme);
    const user = useAuthStore((s) => s.user);
    const logout = useLogout();
    const [filter, setFilter] = useState('');
    const { data: laterCount } = useLaterCount();

    const shown = (feeds ?? []).filter((f) => f.title.toLowerCase().includes(filter.trim().toLowerCase()));
    const views: { label: string; icon: IconName; count?: number; onClick: () => void }[] = [
        { label: 'À lire', icon: 'inbox', count: unread, onClick: () => setScope(null) },
        { label: 'Favoris', icon: 'star', onClick: () => setScope('favorites') },
        { label: 'Plus tard', icon: 'clock', count: laterCount, onClick: () => setScope('later') },
    ];

    return (
        <main className="flex-1 min-h-0 overflow-y-auto overscroll-contain bg-carbon pt-safe">
            <header className="px-5 pt-3 pb-3 flex flex-col gap-3">
                <div className="flex items-center justify-between gap-3">
                    <h1 className="text-[34px] font-semibold leading-tight">Mes flux</h1>
                    <button onClick={() => openDialog('add')} className="btn-primary !pl-3 !pr-4 !text-[15px]">
                        <Icon name="plus" size={18} strokeWidth={2.2} />
                        Ajouter
                    </button>
                </div>
                {(feeds?.length ?? 0) > 6 && (
                    <div className="relative">
                        <Icon name="search" size={18} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-paper-muted" />
                        <label htmlFor="feeds-filter" className="sr-only">Filtrer mes flux</label>
                        <input
                            id="feeds-filter"
                            type="search"
                            value={filter}
                            onChange={(e) => setFilter(e.target.value)}
                            placeholder="Filtrer mes flux"
                            className="input-field !py-2.5 !pl-10"
                        />
                    </div>
                )}
            </header>

            <div className="px-4 pb-8 flex flex-col gap-2">
                <h2 className="font-sans px-1 text-[13px] font-semibold text-paper-muted">Vues</h2>
                <ul role="list" className={group}>
                    {views.map((v) => (
                        <li key={v.label}>
                            <button onClick={v.onClick} className={rowBtn}>
                                <span aria-hidden="true" className="w-8 h-8 rounded-[9px] bg-nature-soft text-nature flex items-center justify-center">
                                    <Icon name={v.icon} size={18} strokeWidth={1.9} />
                                </span>
                                <span className="flex-1 font-semibold">{v.label}</span>
                                {!!v.count && <span className="text-sm text-paper-muted tabular-nums">{v.count}</span>}
                                <Icon name="chevronRight" size={18} strokeWidth={2} className="text-paper-muted" />
                            </button>
                        </li>
                    ))}
                </ul>

                <h2 className="font-sans mt-4 px-1 text-[13px] font-semibold text-paper-muted">
                    Abonnements{feeds ? ` · ${feeds.length}` : ''}
                </h2>
                {isPending ? (
                    <div className={`${group} h-40 animate-pulse`} aria-label="Chargement" role="status" />
                ) : shown.length === 0 ? (
                    <p className="px-1 text-sm text-paper-muted">
                        {filter ? 'Aucun flux ne correspond.' : 'Aucun flux pour l’instant : ajoutez-en un ou importez un fichier OPML.'}
                    </p>
                ) : (
                    <ul role="list" className={group}>
                        {shown.map((f) => (
                            <li key={f.id}>
                                <button onClick={() => setScope(f.id)} className={`${rowBtn} !min-h-[60px] py-2`}>
                                    <FeedAvatar id={f.id} title={f.title} size={32} />
                                    <span className="flex-1 min-w-0">
                                        <span className="block font-semibold truncate">{f.title}</span>
                                        <span className={`block text-[13px] truncate ${f.fetch_error ? 'text-danger' : 'text-paper-muted'}`}>
                                            {f.fetch_error
                                                ? 'Ne se met plus à jour'
                                                : f.last_fetched_at
                                                  ? `Mis à jour ${formatRelative(f.last_fetched_at)}`
                                                  : f.url}
                                        </span>
                                    </span>
                                    {f.fetch_error ? (
                                        <Icon name="alert" size={20} className="text-danger" label="Erreur" />
                                    ) : (f.unread_count ?? 0) > 0 ? (
                                        <span className="min-w-7 h-6 px-2 rounded-full bg-carbon-dark text-xs font-bold flex items-center justify-center tabular-nums">
                                            {f.unread_count}
                                        </span>
                                    ) : null}
                                </button>
                            </li>
                        ))}
                    </ul>
                )}

                <h2 className="font-sans mt-4 px-1 text-[13px] font-semibold text-paper-muted">Thème</h2>
                <div className="segmented w-full" role="group" aria-label="Thème">
                    {THEMES.map((t) => (
                        <button key={t.value} className="flex-1" aria-pressed={theme === t.value} onClick={() => setTheme(t.value)}>
                            {t.label}
                        </button>
                    ))}
                </div>

                <ul role="list" className={`${group} mt-4`}>
                    <li><button onClick={onManage} className={rowBtn}>Gérer mes flux (renommer, actualiser, supprimer)</button></li>
                    <li><button onClick={() => openDialog('add')} className={rowBtn}>Importer un fichier OPML</button></li>
                    <li><a href="/api/v1/feeds/export/opml" className={rowBtn}>Exporter mes flux (OPML)</a></li>
                    <li>
                        <button onClick={() => logout.mutate()} className={`${rowBtn} !text-danger font-semibold`}>
                            Se déconnecter
                        </button>
                    </li>
                </ul>
                {user && <p className="px-1 pt-1 text-xs text-paper-muted text-center">Connecté en tant que {user.email}</p>}
            </div>
        </main>
    );
}

// ---------------------------------------------------------------- management ---

type Filter = 'all' | 'error' | 'silent' | 'unread';
type Sort = 'name' | 'unread' | 'updated';

const FILTERS: { value: Filter; label: string }[] = [
    { value: 'all', label: 'Tous' },
    { value: 'error', label: 'En erreur' },
    { value: 'silent', label: 'Silencieux' },
    { value: 'unread', label: 'Non lus' },
];

const HEALTH_LABEL: Record<FeedHealth, string> = { ok: 'OK', error: 'Erreur', silent: 'Silencieux' };
const HEALTH_DOT: Record<FeedHealth, string> = { ok: 'bg-nature', error: 'bg-danger', silent: 'bg-paper-muted' };
const HEALTH_TEXT: Record<FeedHealth, string> = { ok: 'text-nature', error: 'text-danger', silent: 'text-paper-muted' };

const chipCls =
    'inline-flex items-center gap-1.5 shrink-0 min-h-11 px-3.5 rounded-full border border-line text-[13px] font-semibold text-paper-muted transition-colors ' +
    'hover:text-paper-white aria-pressed:bg-select aria-pressed:border-nature/40 aria-pressed:text-paper-white';
const smallBtn = 'inline-flex items-center gap-1.5 min-h-11 px-3.5 rounded-full text-[13px] font-semibold transition-colors disabled:opacity-50';

function hostOf(url?: string) {
    if (!url) return '';
    try {
        return new URL(url).host.replace(/^www\./, '');
    } catch {
        return url;
    }
}

function plural(n: number, one: string, many: string) {
    return `${n} ${n > 1 ? many : one}`;
}

function StatusBadge({ health }: { health: FeedHealth }) {
    return (
        <span className={`inline-flex items-center gap-1.5 text-[13px] font-semibold ${HEALTH_TEXT[health]}`}>
            <span aria-hidden="true" className={`w-2 h-2 rounded-full ${HEALTH_DOT[health]}`} />
            {HEALTH_LABEL[health]}
        </span>
    );
}

/** Rename, refresh, delete, bulk actions and feed health. */
function FeedsManager({ wide, onBack }: { wide: boolean; onBack?: () => void }) {
    const qc = useQueryClient();
    const { data: feeds, isPending } = useFeeds();
    const openDialog = useUI((s) => s.openDialog);
    const setScope = useUI((s) => s.setScope);
    const setDrawerOpen = useUI((s) => s.setDrawerOpen);

    const [query, setQuery] = useState('');
    const [filter, setFilter] = useState<Filter>('all');
    const [sort, setSort] = useState<Sort>('name');
    const [selected, setSelected] = useState<Set<string>>(() => new Set());
    const [expanded, setExpanded] = useState<Set<string>>(() => new Set());
    const [detailId, setDetailId] = useState<string | null>(null);
    const [renameId, setRenameId] = useState<string | null>(null);
    const [renameValue, setRenameValue] = useState('');
    const [confirmId, setConfirmId] = useState<string | null>(null);
    const [bulkConfirm, setBulkConfirm] = useState(false);
    const [notice, setNotice] = useState('');
    const fileRef = useRef<HTMLInputElement>(null);
    const headCheck = useRef<HTMLInputElement>(null);

    const all = useMemo(() => feeds ?? [], [feeds]);
    const healthOf = (f: Feed) => feedHealth(f);

    const counts: Record<Filter, number> = {
        all: all.length,
        error: all.filter((f) => healthOf(f) === 'error').length,
        silent: all.filter((f) => healthOf(f) === 'silent').length,
        unread: all.filter((f) => (f.unread_count ?? 0) > 0).length,
    };

    const q = query.trim().toLowerCase();
    const shown = all
        .filter((f) => !q || f.title.toLowerCase().includes(q) || f.url.toLowerCase().includes(q) || (f.site_url ?? '').toLowerCase().includes(q))
        .filter((f) => {
            if (filter === 'error') return healthOf(f) === 'error';
            if (filter === 'silent') return healthOf(f) === 'silent';
            if (filter === 'unread') return (f.unread_count ?? 0) > 0;
            return true;
        })
        .sort((a, b) => {
            if (sort === 'unread') return (b.unread_count ?? 0) - (a.unread_count ?? 0) || a.title.localeCompare(b.title, 'fr');
            if (sort === 'updated') {
                const ta = a.last_article_at ? new Date(a.last_article_at).getTime() : -Infinity;
                const tb = b.last_article_at ? new Date(b.last_article_at).getTime() : -Infinity;
                return tb - ta || a.title.localeCompare(b.title, 'fr');
            }
            return a.title.localeCompare(b.title, 'fr', { sensitivity: 'base' });
        });

    // Selection only counts feeds that still exist.
    const selectedFeeds = all.filter((f) => selected.has(f.id));
    const allShownSelected = shown.length > 0 && shown.every((f) => selected.has(f.id));
    const someShownSelected = shown.some((f) => selected.has(f.id));
    useEffect(() => {
        if (headCheck.current) headCheck.current.indeterminate = someShownSelected && !allShownSelected;
    }, [someShownSelected, allShownSelected]);

    // Changing the selection cancels a pending bulk deletion.
    const select = (update: (s: Set<string>) => Set<string>) => {
        setSelected(update);
        setBulkConfirm(false);
    };

    const detail = wide ? all.find((f) => f.id === detailId) : undefined;

    const toggle = (set: Set<string>, id: string) => {
        const next = new Set(set);
        if (next.has(id)) next.delete(id);
        else next.add(id);
        return next;
    };

    const invalidate = () => {
        qc.invalidateQueries({ queryKey: ['feeds'] });
        qc.invalidateQueries({ queryKey: ['articles'] });
    };

    // A deleted feed can no longer be the list's scope (without leaving this page).
    const forget = (ids: string[]) => {
        const scope = useUI.getState().scope;
        if (scope && ids.includes(scope)) useUI.setState({ scope: null });
        setSelected((s) => new Set([...s].filter((id) => !ids.includes(id))));
        if (detailId && ids.includes(detailId)) setDetailId(null);
    };

    const rename = useMutation({
        mutationFn: ({ id, title }: { id: string; title: string }) => feedsApi.update(id, { title }),
        onSuccess: (_, { title }) => {
            qc.invalidateQueries({ queryKey: ['feeds'] });
            setRenameId(null);
            setNotice(`Flux renommé en « ${title} ».`);
        },
        onError: () => setNotice('Le renommage a échoué.'),
    });

    const remove = useMutation({
        mutationFn: (f: Feed) => feedsApi.delete(f.id),
        onSuccess: (_, f) => {
            invalidate();
            forget([f.id]);
            setConfirmId(null);
            setNotice(`« ${f.title} » a été supprimé.`);
        },
        onError: () => setNotice('La suppression a échoué.'),
    });

    const refresh = useMutation({
        mutationFn: (f: Feed) => feedsApi.refreshOne(f.id),
        onSuccess: (_, f) => setNotice(`Actualisation de « ${f.title} » lancée.`),
        onError: () => setNotice('L’actualisation n’a pas pu être lancée.'),
    });

    const bulkRead = useMutation({
        mutationFn: (list: Feed[]) => Promise.all(list.map((f) => articlesApi.markAllRead(f.id))),
        onSuccess: (res) => {
            invalidate();
            const n = res.reduce((sum, r) => sum + (r.count ?? 0), 0);
            setNotice(`${plural(n, 'article marqué', 'articles marqués')} comme lu${n > 1 ? 's' : ''}.`);
        },
        onError: () => {
            invalidate();
            setNotice('Certains flux n’ont pas pu être marqués comme lus.');
        },
    });

    const bulkDelete = useMutation({
        mutationFn: async (list: Feed[]) => {
            const res = await Promise.allSettled(list.map((f) => feedsApi.delete(f.id)));
            return list.filter((_, i) => res[i].status === 'fulfilled').map((f) => f.id);
        },
        onSuccess: (deleted, list) => {
            invalidate();
            forget(deleted);
            setBulkConfirm(false);
            setNotice(
                deleted.length === list.length
                    ? `${plural(deleted.length, 'flux supprimé', 'flux supprimés')}.`
                    : `${deleted.length} sur ${list.length} flux supprimés ; les autres ont échoué.`,
            );
        },
    });

    const importOpml = useMutation({
        mutationFn: (file: File) => feedsApi.importOPML(file),
        onSuccess: (r) => {
            invalidate();
            setNotice(`${plural(r.imported, 'flux importé', 'flux importés')}${r.skipped ? `, ${r.skipped} déjà présent${r.skipped > 1 ? 's' : ''}` : ''}.`);
        },
        onError: () => setNotice('Fichier OPML invalide ou trop volumineux.'),
    });

    const startRename = (f: Feed) => {
        setConfirmId(null);
        setRenameId(f.id);
        setRenameValue(f.title);
    };
    const submitRename = (f: Feed) => {
        const title = renameValue.trim();
        if (!title || title === f.title) {
            setRenameId(null);
            return;
        }
        rename.mutate({ id: f.id, title });
    };

    const header = (
        <header className={`flex flex-wrap items-center gap-x-3 gap-y-3 ${wide ? 'px-8 pt-7 pb-4' : 'px-4 pt-3 pb-3'}`}>
            {wide && (
                // 1024–1279px: the sidebar is a drawer.
                <button onClick={() => setDrawerOpen(true)} className="xl:hidden tool-btn -ml-2" aria-label="Navigation et flux" title="Navigation et flux">
                    <Icon name="menu" size={22} />
                </button>
            )}
            {onBack && (
                <button onClick={onBack} className="inline-flex items-center gap-0.5 min-h-11 -ml-1 pr-2.5 rounded-full text-nature text-base font-semibold">
                    <Icon name="chevronLeft" size={24} strokeWidth={2} />
                    Flux
                </button>
            )}
            <div className="flex items-baseline gap-3 min-w-0 basis-full sm:basis-auto">
                <h1 className={`font-serif font-semibold leading-tight ${wide ? 'text-[32px]' : 'text-[28px]'}`}>Mes flux</h1>
                <span className="text-sm text-paper-muted tabular-nums">{plural(all.length, 'abonnement', 'abonnements')}</span>
            </div>
            <span className="flex-1" />
            <div className="flex flex-wrap items-center gap-1.5">
                <input
                    ref={fileRef}
                    type="file"
                    accept=".opml,.xml,text/xml,application/xml"
                    className="sr-only"
                    tabIndex={-1}
                    aria-hidden="true"
                    onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) importOpml.mutate(file);
                        e.target.value = '';
                    }}
                />
                <button onClick={() => fileRef.current?.click()} className="btn-ghost" disabled={importOpml.isPending}>
                    <Icon name="upload" size={18} />
                    {importOpml.isPending ? 'Import en cours…' : 'Importer OPML'}
                </button>
                <a href="/api/v1/feeds/export/opml" className="btn-ghost">
                    <Icon name="download" size={18} />
                    Exporter
                </a>
                <button onClick={() => openDialog('add')} className="btn-primary">
                    <Icon name="plus" size={18} strokeWidth={2.2} />
                    Ajouter un flux
                </button>
            </div>
        </header>
    );

    const toolbar = (
        <div className={`flex flex-wrap items-center gap-x-3 gap-y-2 ${wide ? 'px-8 pb-4' : 'px-4 pb-3'}`}>
            <div className="relative w-full sm:w-64">
                <Icon name="search" size={18} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-paper-muted" />
                <label htmlFor="manage-filter" className="sr-only">Filtrer les flux</label>
                <input
                    id="manage-filter"
                    type="search"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Filtrer les flux"
                    className="input-field !py-2.5 !pl-10"
                />
            </div>
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar max-w-full" role="group" aria-label="Filtrer par état">
                {FILTERS.map((f) => (
                    <button key={f.value} className={chipCls} aria-pressed={filter === f.value} onClick={() => setFilter(f.value)}>
                        {f.value === 'error' && <span aria-hidden="true" className="w-2 h-2 rounded-full bg-danger" />}
                        {f.value === 'silent' && <span aria-hidden="true" className="w-2 h-2 rounded-full bg-paper-muted" />}
                        {f.label}
                        <span className="tabular-nums font-normal">{counts[f.value]}</span>
                    </button>
                ))}
            </div>
            <span className="flex-1" />
            <label className="inline-flex items-center gap-2 text-[13px] text-paper-muted">
                Trier par
                <select
                    value={sort}
                    onChange={(e) => setSort(e.target.value as Sort)}
                    className="min-h-11 pl-3 pr-8 rounded-xl border border-line bg-carbon-light text-paper-white text-[13px] font-semibold"
                >
                    <option value="name">Nom</option>
                    <option value="unread">Non lus</option>
                    <option value="updated">Dernière mise à jour</option>
                </select>
            </label>
        </div>
    );

    const bulkBar = selectedFeeds.length > 0 && (
        <div
            role="region"
            aria-label="Actions groupées"
            className={`flex flex-wrap items-center gap-2 py-2 bg-select border-y border-line ${wide ? 'px-8' : 'px-4'}`}
        >
            {bulkConfirm && selectedFeeds.length > 0 ? (
                <>
                    <p className="text-sm font-semibold text-paper-white mr-auto">
                        Supprimer {plural(selectedFeeds.length, 'flux', 'flux')} et tous leurs articles ? Cette action est définitive.
                    </p>
                    <button
                        autoFocus
                        className={`${smallBtn} bg-danger text-carbon-light hover:opacity-90`}
                        disabled={bulkDelete.isPending}
                        onClick={() => bulkDelete.mutate(selectedFeeds)}
                    >
                        <Icon name="trash" size={16} />
                        {bulkDelete.isPending ? 'Suppression…' : 'Supprimer définitivement'}
                    </button>
                    <button className={`${smallBtn} text-paper-white hover:bg-carbon-dark`} onClick={() => setBulkConfirm(false)}>
                        Annuler
                    </button>
                </>
            ) : (
                <>
                    <p className="text-sm font-semibold text-paper-white mr-auto">
                        {plural(selectedFeeds.length, 'flux sélectionné', 'flux sélectionnés')}
                    </p>
                    <button
                        className={`${smallBtn} text-nature hover:bg-nature/10`}
                        disabled={bulkRead.isPending}
                        onClick={() => bulkRead.mutate(selectedFeeds)}
                    >
                        <Icon name="checkAll" size={16} />
                        Tout marquer comme lu
                    </button>
                    <button className={`${smallBtn} text-danger hover:bg-danger/10`} onClick={() => setBulkConfirm(true)}>
                        <Icon name="trash" size={16} />
                        Supprimer
                    </button>
                    <button
                        className={`${smallBtn} text-paper-muted hover:text-paper-white`}
                        onClick={() => {
                            setSelected(new Set());
                            setBulkConfirm(false);
                        }}
                    >
                        Désélectionner
                    </button>
                </>
            )}
        </div>
    );

    const th = 'px-2 py-2.5 text-left text-xs font-semibold text-paper-muted';
    const td = 'px-2 py-2 align-middle';

    const table = isPending ? (
        <div className={`mx-4 ${wide ? 'lg:mx-8' : ''} h-48 rounded-2xl bg-carbon-dark animate-pulse`} role="status" aria-label="Chargement" />
    ) : all.length === 0 ? (
        <p className={`text-sm text-paper-muted ${wide ? 'px-8' : 'px-4'}`}>Aucun flux pour l’instant : ajoutez-en un ou importez un fichier OPML.</p>
    ) : shown.length === 0 ? (
        <p className={`text-sm text-paper-muted ${wide ? 'px-8' : 'px-4'}`} role="status">Aucun flux ne correspond.</p>
    ) : (
        <table className="w-full table-fixed border-collapse text-sm">
            <caption className="sr-only">Abonnements</caption>
            <colgroup>
                <col className={wide ? 'w-[60px]' : 'w-[52px]'} />
                <col />
                <col className="hidden lg:table-column w-[84px]" />
                <col className="hidden lg:table-column w-[150px]" />
                <col className="hidden lg:table-column w-[124px]" />
                <col className="w-[148px]" />
            </colgroup>
            <thead className="border-b border-line">
                <tr>
                    <th scope="col" className={`${th} ${wide ? 'pl-6' : 'pl-2'}`}>
                        <label className="flex items-center justify-center w-11 h-11 cursor-pointer">
                            <input
                                ref={headCheck}
                                type="checkbox"
                                className="w-[18px] h-[18px] accent-nature cursor-pointer"
                                checked={allShownSelected}
                                onChange={() =>
                                    select((s) => {
                                        const next = new Set(s);
                                        for (const f of shown) {
                                            if (allShownSelected) next.delete(f.id);
                                            else next.add(f.id);
                                        }
                                        return next;
                                    })
                                }
                                aria-label="Sélectionner tous les flux affichés"
                            />
                        </label>
                    </th>
                    <th scope="col" className={th}>Flux</th>
                    <th scope="col" className={`${th} hidden lg:table-cell`}>Non lus</th>
                    <th scope="col" className={`${th} hidden lg:table-cell`}>Mise à jour</th>
                    <th scope="col" className={`${th} hidden lg:table-cell`}>État</th>
                    <th scope="col" className={`${th} text-right ${wide ? 'pr-8' : 'pr-4'}`}>Actions</th>
                </tr>
            </thead>
            <tbody>
                {shown.map((f) => {
                    const health = healthOf(f);
                    const isOpen = expanded.has(f.id);
                    const unread = f.unread_count ?? 0;
                    const updated = f.last_article_at ? formatRelative(f.last_article_at) : 'Aucun article';
                    return (
                        <Fragment key={f.id}>
                            <tr className={`border-b border-line ${detailId === f.id && wide ? 'bg-select' : selected.has(f.id) ? 'bg-carbon-dark/60' : ''}`}>
                                <td className={`${td} ${wide ? 'pl-6' : 'pl-2'}`}>
                                    <label className="flex items-center justify-center w-11 h-11 cursor-pointer">
                                        <input
                                            type="checkbox"
                                            className="w-[18px] h-[18px] accent-nature cursor-pointer"
                                            checked={selected.has(f.id)}
                                            onChange={() => select((s) => toggle(s, f.id))}
                                            aria-label={`Sélectionner ${f.title}`}
                                        />
                                    </label>
                                </td>
                                <td className={td}>
                                    {renameId === f.id ? (
                                        <form
                                            className="flex flex-wrap items-center gap-2"
                                            onSubmit={(e) => {
                                                e.preventDefault();
                                                submitRename(f);
                                            }}
                                        >
                                            <FeedAvatar id={f.id} title={f.title} size={32} className="hidden lg:inline-flex" />
                                            <input
                                                value={renameValue}
                                                onChange={(e) => setRenameValue(e.target.value)}
                                                onKeyDown={(e) => {
                                                    if (e.key === 'Escape') {
                                                        e.stopPropagation();
                                                        setRenameId(null);
                                                    }
                                                }}
                                                className="input-field !py-2 !px-3 text-sm flex-1 !w-auto min-w-[8rem]"
                                                aria-label={`Nouveau nom pour ${f.title}`}
                                                maxLength={512}
                                                autoFocus
                                            />
                                            <button type="submit" className={`${smallBtn} bg-nature text-on-nature hover:bg-nature-light`} disabled={rename.isPending}>
                                                Enregistrer
                                            </button>
                                            <button type="button" className={`${smallBtn} text-paper-muted hover:text-paper-white`} onClick={() => setRenameId(null)}>
                                                Annuler
                                            </button>
                                        </form>
                                    ) : (
                                        <button
                                            className="w-full min-h-11 flex items-center gap-3 text-left rounded-lg"
                                            onClick={() => (wide ? setDetailId(detailId === f.id ? null : f.id) : setScope(f.id))}
                                            aria-pressed={wide ? detailId === f.id : undefined}
                                            title={wide ? 'Afficher le détail' : 'Lire ce flux'}
                                        >
                                            <FeedAvatar id={f.id} title={f.title} size={32} />
                                            <span className="min-w-0 flex-1">
                                                <span className="block font-semibold text-paper-white truncate">{f.title}</span>
                                                <span className="hidden lg:block text-xs text-paper-muted truncate">{hostOf(f.site_url || f.url)}</span>
                                                {/* Compact layout: the hidden columns, in one line. */}
                                                <span className="lg:hidden flex items-center gap-1.5 text-xs text-paper-muted truncate">
                                                    <StatusBadge health={health} />
                                                    <span aria-hidden="true">·</span>
                                                    <span className="truncate">{unread > 0 ? `${unread} non lus` : updated}</span>
                                                </span>
                                            </span>
                                        </button>
                                    )}
                                </td>
                                <td className={`${td} hidden lg:table-cell`}>
                                    {unread > 0 ? (
                                        <span className="inline-flex min-w-7 h-6 px-2 rounded-full bg-carbon-dark text-xs font-bold items-center justify-center tabular-nums">
                                            {unread}
                                            <span className="sr-only"> non lus</span>
                                        </span>
                                    ) : (
                                        <span className="text-paper-muted">
                                            <span aria-hidden="true">—</span>
                                            <span className="sr-only">Aucun non lu</span>
                                        </span>
                                    )}
                                </td>
                                <td className={`${td} hidden lg:table-cell text-paper-muted`} title={f.last_article_at ? `Dernier article : ${new Date(f.last_article_at).toLocaleString('fr-FR')}` : undefined}>
                                    {updated}
                                </td>
                                <td className={`${td} hidden lg:table-cell`}>
                                    {health === 'error' ? (
                                        <button
                                            className="inline-flex items-center gap-1 min-h-11 -ml-1 px-1 rounded-lg"
                                            aria-expanded={isOpen}
                                            aria-controls={`feed-err-${f.id}`}
                                            onClick={() => setExpanded((s) => toggle(s, f.id))}
                                            title={isOpen ? 'Masquer l’erreur' : 'Afficher l’erreur'}
                                        >
                                            <StatusBadge health={health} />
                                            <Icon name={isOpen ? 'chevronUp' : 'chevronDown'} size={16} className="text-paper-muted" />
                                        </button>
                                    ) : (
                                        <StatusBadge health={health} />
                                    )}
                                </td>
                                <td className={`${td} ${wide ? 'pr-6' : 'pr-2'}`}>
                                    <div className="flex items-center justify-end">
                                        {!wide && health === 'error' && (
                                            <button
                                                className="tool-btn !text-danger"
                                                aria-expanded={isOpen}
                                                aria-controls={`feed-err-${f.id}`}
                                                onClick={() => setExpanded((s) => toggle(s, f.id))}
                                                aria-label={`Erreur de ${f.title}`}
                                                title="Afficher l’erreur"
                                            >
                                                <Icon name="alert" size={18} />
                                            </button>
                                        )}
                                        <button className="tool-btn" onClick={() => startRename(f)} aria-label={`Renommer ${f.title}`} title="Renommer">
                                            <Icon name="pencil" size={18} />
                                        </button>
                                        <button
                                            className="tool-btn"
                                            onClick={() => refresh.mutate(f)}
                                            disabled={refresh.isPending && refresh.variables?.id === f.id}
                                            aria-label={`Actualiser ${f.title}`}
                                            title="Actualiser"
                                        >
                                            <Icon name="refresh" size={18} className={refresh.isPending && refresh.variables?.id === f.id ? 'animate-spin' : ''} />
                                        </button>
                                        <button
                                            className="tool-btn hover:!text-danger hover:!bg-danger/10"
                                            onClick={() => {
                                                setRenameId(null);
                                                setConfirmId(f.id);
                                            }}
                                            aria-label={`Supprimer ${f.title}`}
                                            title="Supprimer"
                                        >
                                            <Icon name="trash" size={18} />
                                        </button>
                                    </div>
                                </td>
                            </tr>
                            {confirmId === f.id && (
                                <tr className="border-b border-line bg-danger/5">
                                    <td colSpan={6} className={`py-2.5 ${wide ? 'px-8' : 'px-4'}`}>
                                        <div className="flex flex-wrap items-center gap-2" role="group" aria-label={`Confirmer la suppression de ${f.title}`}>
                                            <p className="mr-auto text-sm text-paper-white">
                                                Supprimer <b>« {f.title} »</b> et tous ses articles ? Cette action est définitive.
                                            </p>
                                            <button
                                                autoFocus
                                                className={`${smallBtn} bg-danger text-carbon-light hover:opacity-90`}
                                                disabled={remove.isPending}
                                                onClick={() => remove.mutate(f)}
                                            >
                                                {remove.isPending ? 'Suppression…' : 'Supprimer'}
                                            </button>
                                            <button className={`${smallBtn} text-paper-white hover:bg-carbon-dark`} onClick={() => setConfirmId(null)}>
                                                Annuler
                                            </button>
                                        </div>
                                    </td>
                                </tr>
                            )}
                            {health === 'error' && isOpen && (
                                <tr id={`feed-err-${f.id}`} className="border-b border-line">
                                    <td colSpan={6} className={`py-2.5 ${wide ? 'pl-[84px] pr-8' : 'px-4'}`}>
                                        <div className="flex flex-wrap items-start gap-3 p-3.5 rounded-xl border border-danger/30 bg-danger/5">
                                            <Icon name="alert" size={18} className="mt-0.5 text-danger shrink-0" />
                                            <div className="flex-1 min-w-[12rem] text-sm">
                                                <p className="font-semibold text-paper-white">Ce flux ne se met plus à jour.</p>
                                                <p className="mt-1 text-paper-muted break-words">
                                                    <code className="font-mono text-[12px]">{f.fetch_error}</code>
                                                </p>
                                                <p className="mt-1 text-xs text-paper-muted">
                                                    {f.last_fetched_at ? `Dernière tentative ${formatRelative(f.last_fetched_at)} · ` : ''}
                                                    Adresse : <span className="break-all">{f.url}</span>
                                                </p>
                                            </div>
                                            <button
                                                className={`${smallBtn} border border-line bg-carbon-light text-paper-white hover:border-nature/50`}
                                                onClick={() => refresh.mutate(f)}
                                                disabled={refresh.isPending && refresh.variables?.id === f.id}
                                            >
                                                <Icon name="refresh" size={16} />
                                                Réessayer
                                            </button>
                                        </div>
                                    </td>
                                </tr>
                            )}
                        </Fragment>
                    );
                })}
            </tbody>
        </table>
    );

    const status = (
        <p role="status" aria-live="polite" className={notice ? `text-sm text-paper-muted ${wide ? 'px-8 pb-3' : 'px-4 pb-3'}` : 'sr-only'}>
            {notice}
        </p>
    );

    if (!wide) {
        return (
            <main className="flex-1 min-h-0 overflow-y-auto overscroll-contain bg-carbon pt-safe pb-6">
                {header}
                {toolbar}
                {status}
                {bulkBar}
                <div className="bg-carbon-light border-y border-line">{table}</div>
            </main>
        );
    }

    return (
        <main className="flex-1 min-h-0 flex bg-carbon">
            <div className="flex-1 min-w-0 overflow-y-auto overscroll-contain pb-10">
                {header}
                {toolbar}
                {status}
                <div className="sticky top-0 z-10">{bulkBar}</div>
                <div className="bg-carbon-light border-y border-line">{table}</div>
            </div>
            {detail && (
                <FeedDetail
                    key={detail.id}
                    feed={detail}
                    health={healthOf(detail)}
                    onClose={() => setDetailId(null)}
                    onRename={() => startRename(detail)}
                    onRefresh={() => refresh.mutate(detail)}
                    refreshing={refresh.isPending && refresh.variables?.id === detail.id}
                    onDelete={() => remove.mutate(detail)}
                    deleting={remove.isPending}
                    onOpen={() => setScope(detail.id)}
                />
            )}
        </main>
    );
}

interface FeedDetailProps {
    feed: Feed;
    health: FeedHealth;
    onClose: () => void;
    onRename: () => void;
    onRefresh: () => void;
    refreshing: boolean;
    onDelete: () => void;
    deleting: boolean;
    onOpen: () => void;
}

/** Right-hand panel: everything known about the selected feed. */
function FeedDetail({ feed, health, onClose, onRename, onRefresh, refreshing, onDelete, deleting, onOpen }: FeedDetailProps) {
    const [confirm, setConfirm] = useState(false);
    const unread = feed.unread_count ?? 0;
    const rows: [string, React.ReactNode][] = [
        ['Site', feed.site_url ? hostOf(feed.site_url) : '—'],
        ['Dernière mise à jour', feed.last_article_at ? formatRelative(feed.last_article_at) : 'Aucun article'],
        ['Dernière vérification', feed.last_fetched_at ? formatRelative(feed.last_fetched_at) : 'Jamais'],
        ['Articles', unread > 0 ? `${unread} non lu${unread > 1 ? 's' : ''}` : 'Tout est lu'],
        ['État', <StatusBadge key="s" health={health} />],
    ];

    return (
        <aside aria-label="Détail du flux" className="w-[320px] shrink-0 border-l border-line bg-carbon-light overflow-y-auto overscroll-contain px-6 py-6">
            <div className="flex items-start justify-between">
                <FeedAvatar id={feed.id} title={feed.title} size={48} />
                <button onClick={onClose} className="tool-btn -mr-2 -mt-1" aria-label="Fermer le détail" title="Fermer le détail">
                    <Icon name="close" size={20} />
                </button>
            </div>
            <h2 className="mt-4 text-[22px] font-semibold leading-snug break-words">{feed.title}</h2>
            <p className="mt-1 text-xs text-paper-muted break-all">{feed.url}</p>

            <dl className="mt-5 divide-y divide-line border-y border-line text-sm">
                {rows.map(([k, v]) => (
                    <div key={k} className="flex items-center justify-between gap-3 py-2.5">
                        <dt className="text-paper-muted">{k}</dt>
                        <dd className="text-right text-paper-white font-medium">{v}</dd>
                    </div>
                ))}
            </dl>

            <FolderPicker feed={feed} />

            {health === 'error' && (
                <p className="mt-4 p-3 rounded-xl bg-danger/5 border border-danger/30 text-sm text-paper-white">
                    <b>Les nouveaux articles ne sont plus récupérés.</b>{' '}
                    <span className="text-paper-muted break-words">{feed.fetch_error}</span>
                </p>
            )}
            {health === 'silent' && (
                <p className="mt-4 p-3 rounded-xl bg-carbon-dark text-sm text-paper-muted">
                    Aucun article publié depuis plus de 30 jours.
                </p>
            )}

            <div className="mt-5 flex flex-wrap gap-2">
                <button onClick={onOpen} className={`${smallBtn} bg-nature text-on-nature hover:bg-nature-light`}>
                    Lire ce flux
                </button>
                <button onClick={onRefresh} disabled={refreshing} className={`${smallBtn} border border-line text-paper-white hover:border-nature/50`}>
                    <Icon name="refresh" size={16} className={refreshing ? 'animate-spin' : ''} />
                    {health === 'error' ? 'Réessayer' : 'Actualiser'}
                </button>
                <button onClick={onRename} className={`${smallBtn} border border-line text-paper-white hover:border-nature/50`}>
                    <Icon name="pencil" size={16} />
                    Renommer
                </button>
                <button onClick={() => setConfirm(true)} className={`${smallBtn} border border-danger/40 text-danger hover:bg-danger/10`}>
                    <Icon name="trash" size={16} />
                    Supprimer
                </button>
            </div>

            {confirm && (
                <div className="mt-4 p-3 rounded-xl border border-danger/30 bg-danger/5" role="group" aria-label="Confirmer la suppression">
                    <p className="text-sm text-paper-white">Supprimer ce flux et tous ses articles ? Cette action est définitive.</p>
                    <div className="mt-2 flex gap-2">
                        <button autoFocus onClick={onDelete} disabled={deleting} className={`${smallBtn} bg-danger text-carbon-light hover:opacity-90`}>
                            {deleting ? 'Suppression…' : 'Supprimer'}
                        </button>
                        <button onClick={() => setConfirm(false)} className={`${smallBtn} text-paper-white hover:bg-carbon-dark`}>
                            Annuler
                        </button>
                    </div>
                </div>
            )}
        </aside>
    );
}

/** Detail panel: the feed's folder, with "Aucun dossier" and a new-folder form. */
function FolderPicker({ feed }: { feed: Feed }) {
    const qc = useQueryClient();
    const { data: folders } = useFolders();
    const [creating, setCreating] = useState(false);
    const [name, setName] = useState('');
    const [error, setError] = useState('');

    const settle = () => {
        qc.invalidateQueries({ queryKey: ['feeds'] });
        qc.invalidateQueries({ queryKey: ['folders'] });
    };
    const assign = useMutation({
        mutationFn: (folderId: string | null) => feedsApi.update(feed.id, { folder_id: folderId }),
        onMutate: () => setError(''),
        onSuccess: settle,
        onError: () => setError('Le classement a échoué.'),
    });
    // A new folder is created and receives this feed right away.
    const create = useMutation({
        mutationFn: async (folderName: string) => {
            const folder = await foldersApi.create(folderName);
            await feedsApi.update(feed.id, { folder_id: folder.id });
            return folder;
        },
        onMutate: () => setError(''),
        onSuccess: () => {
            settle();
            setCreating(false);
            setName('');
        },
        onError: (e) => {
            settle();
            setError(e instanceof ApiError && e.status === 409 ? 'Un dossier porte déjà ce nom.' : 'La création du dossier a échoué.');
        },
    });

    const createFolder = () => {
        const trimmed = name.trim();
        if (!trimmed || create.isPending) return;
        create.mutate(trimmed);
    };
    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        createFolder();
    };
    const cancel = () => {
        setCreating(false);
        setName('');
        setError('');
    };

    return (
        <div className="mt-5">
            <label htmlFor={`folder-${feed.id}`} className="block text-xs font-semibold text-paper-muted">
                Dossier
            </label>
            <div className="mt-1.5 flex items-center gap-2">
                <select
                    id={`folder-${feed.id}`}
                    value={feed.folder_id ?? ''}
                    onChange={(e) => assign.mutate(e.target.value || null)}
                    disabled={assign.isPending}
                    className="input-field flex-1 min-w-0 !py-2 text-sm"
                >
                    <option value="">Aucun dossier</option>
                    {(folders ?? []).map((d) => (
                        <option key={d.id} value={d.id}>{d.name}</option>
                    ))}
                </select>
                {!creating && (
                    <button type="button" onClick={() => setCreating(true)} className="tool-btn shrink-0" aria-label="Nouveau dossier" title="Nouveau dossier">
                        <Icon name="plus" size={18} strokeWidth={2} />
                    </button>
                )}
            </div>
            {creating && (
                <form onSubmit={submit} className="mt-2 flex flex-wrap items-center gap-2">
                    <label htmlFor={`new-folder-${feed.id}`} className="sr-only">Nom du nouveau dossier</label>
                    <input
                        id={`new-folder-${feed.id}`}
                        autoFocus
                        value={name}
                        maxLength={120}
                        onChange={(e) => setName(e.target.value)}
                        onKeyDown={(e) => {
                            // Handled here: implicit submission is skipped while "Créer" is disabled.
                            if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
                                e.preventDefault();
                                createFolder();
                            } else if (e.key === 'Escape') {
                                e.preventDefault();
                                e.stopPropagation();
                                cancel();
                            }
                        }}
                        placeholder="Nom du dossier"
                        className="input-field flex-1 min-w-0 !py-2 text-sm"
                    />
                    <button type="submit" disabled={!name.trim() || create.isPending} className={`${smallBtn} bg-nature text-on-nature hover:bg-nature-light`}>
                        Créer
                    </button>
                    <button type="button" onClick={cancel} className={`${smallBtn} text-paper-white hover:bg-carbon-dark`}>
                        Annuler
                    </button>
                </form>
            )}
            <p role="status" className="mt-1 min-h-0 text-xs text-danger empty:hidden">{error}</p>
        </div>
    );
}

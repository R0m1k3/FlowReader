import { useId, useRef, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { feedsApi } from '../api/feeds';
import { ApiError } from '../api/client';
import { SUGGESTED_FEEDS, type SuggestedFeed } from '../lib/suggestedFeeds';
import { FeedAvatar } from './FeedAvatar';
import { Icon } from './Icon';

interface OnboardingProps {
    onAddFeed: () => void;
}

/**
 * First-launch panel, shown while the user has no feed: OPML import, manual
 * add and one-click suggestions. The normal list takes over as soon as the
 * feed list (['feeds']) is no longer empty.
 */
export function Onboarding({ onAddFeed }: OnboardingProps) {
    const qc = useQueryClient();
    const fileInput = useRef<HTMLInputElement>(null);
    const [importResult, setImportResult] = useState<string | null>(null);

    const importMutation = useMutation({
        mutationFn: (file: File) => feedsApi.importOPML(file),
        onSuccess: (res) => {
            qc.invalidateQueries({ queryKey: ['feeds'] });
            setImportResult(
                res.imported > 0
                    ? `${res.imported} flux importé${res.imported > 1 ? 's' : ''}.`
                    : 'Aucun flux importé : le fichier ne contient pas de nouveau flux.',
            );
        },
        onMutate: () => setImportResult(null),
    });

    return (
        <div className="max-w-[640px] mx-auto px-5 sm:px-8 py-12 sm:py-16">
            <span aria-hidden="true" className="w-14 h-14 rounded-full bg-nature-soft text-nature flex items-center justify-center">
                <Icon name="rss" size={26} strokeWidth={2} />
            </span>
            <h2 className="mt-5 font-serif text-[32px] font-semibold leading-[1.1] tracking-[-0.015em]">Bienvenue dans FlowReader</h2>
            <p className="mt-3 text-[15px] leading-relaxed text-paper-muted max-w-[52ch]">
                Abonnez-vous à vos sites préférés : leurs nouveaux articles arrivent ici, au calme, sans publicité ni algorithme.
                Importez vos abonnements existants ou commencez par quelques suggestions.
            </p>

            <div className="mt-7 flex flex-wrap gap-3">
                <input
                    ref={fileInput}
                    type="file"
                    accept=".opml,.xml"
                    className="hidden"
                    onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) importMutation.mutate(file);
                        e.target.value = '';
                    }}
                />
                <button onClick={() => fileInput.current?.click()} disabled={importMutation.isPending} className="btn-primary">
                    <Icon name="upload" size={17} strokeWidth={2} />
                    {importMutation.isPending ? 'Import en cours…' : 'Importer un fichier OPML'}
                </button>
                <button onClick={onAddFeed} className="btn-secondary">
                    <Icon name="plus" size={17} strokeWidth={2} />
                    Ajouter un flux
                </button>
            </div>
            <p className="mt-3 text-sm min-h-5" role="status" aria-live="polite">
                {importResult && <span className="text-paper-muted">{importResult}</span>}
                {importMutation.isError && <span className="text-danger">Fichier OPML invalide ou trop volumineux.</span>}
            </p>

            <section aria-labelledby="suggestions-title" className="mt-8">
                <h3 id="suggestions-title" className="font-sans text-xs font-semibold uppercase tracking-[0.06em] text-paper-muted">
                    Suggestions
                </h3>
                <ul className="mt-3 surface-card !shadow-none divide-y divide-line overflow-hidden">
                    {SUGGESTED_FEEDS.map((feed) => (
                        <SuggestionRow key={feed.url} feed={feed} />
                    ))}
                </ul>
            </section>
        </div>
    );
}

function SuggestionRow({ feed }: { feed: SuggestedFeed }) {
    const qc = useQueryClient();
    const add = useMutation({
        mutationFn: () => feedsApi.add({ url: feed.url }),
        onSuccess: () => qc.invalidateQueries({ queryKey: ['feeds'] }),
    });
    const errorId = useId();
    const error =
        add.error instanceof ApiError && add.error.status === 409
            ? 'Vous êtes déjà abonné à ce flux.'
            : 'Ajout impossible : le flux ne répond pas. Réessayez plus tard.';

    return (
        <li className="flex items-center gap-3 px-4 py-3">
            <FeedAvatar id={feed.url} title={feed.name} size={36} />
            <div className="flex-1 min-w-0">
                <p className="text-[15px] font-semibold text-paper-white truncate">{feed.name}</p>
                <p className="text-[13px] text-paper-muted">{feed.category}</p>
                {add.isError && (
                    <p id={errorId} role="alert" className="mt-1 text-[13px] text-danger">{error}</p>
                )}
            </div>
            <button
                onClick={() => add.mutate()}
                disabled={add.isPending || add.isSuccess}
                className="btn-secondary !min-h-10 !px-4 shrink-0"
                aria-describedby={add.isError ? errorId : undefined}
            >
                {add.isPending ? 'Ajout…' : add.isSuccess ? 'Ajouté' : 'Ajouter'}
                <span className="sr-only"> {feed.name}</span>
            </button>
        </li>
    );
}

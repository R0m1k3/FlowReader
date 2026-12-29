import { Icon } from '../Icon';

interface FocusEmptyStateProps {
    onBack: () => void;
    complete?: boolean;
    onUndo?: () => void;
    busy?: boolean;
    error?: string;
}

export function FocusEmptyState({ onBack, complete, onUndo, busy, error }: FocusEmptyStateProps) {
    return (
        <div className="flex-1 flex flex-col items-center justify-center text-center gap-5 px-6 animate-rise">
            <span aria-hidden="true" className="w-20 h-20 rounded-full bg-nature-soft text-nature flex items-center justify-center">
                <Icon name="check" size={36} strokeWidth={2.2} />
            </span>
            <div className="space-y-1.5">
                <h1 className="text-3xl font-semibold text-paper-white">{complete ? 'Fin de la série' : 'Aucun article à trier'}</h1>
                <p className="text-paper-muted">{complete ? 'Rouvrez Focus pour trier les articles suivants.' : 'Les articles gardés restent dans « Plus tard ».'}</p>
            </div>
            {error && <p role="alert" className="text-sm text-danger">{error}</p>}
            {onUndo && <button className="btn-secondary" disabled={busy} onClick={onUndo}>Annuler la dernière action</button>}
            <button onClick={onBack} className="btn-primary !px-6" autoFocus>Retour à la liste</button>
        </div>
    );
}

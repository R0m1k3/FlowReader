import { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useMotionValue, useTransform, type PanInfo } from 'framer-motion';
import { ApiError, type Article } from '../../api/articles';
import { useArticleActions } from '../../hooks/useArticleActions';
import { FocusEmptyState } from './FocusEmptyState';
import { FocusCard } from './FocusCard';
import { Reader } from '../reader/Reader';
import { Icon } from '../Icon';

interface FocusCardStackProps {
    articles: Article[];
    onExit: () => void;
}

type Action = 'read' | 'keep';

interface SwipeableCardProps {
    article: Article;
    index: number;
    isTop: boolean;
    onAction: (action: Action) => void;
}

/** A single draggable card (framer-motion drag; no extra gesture library). */
function SwipeableCard({ article, index, isTop, onAction }: SwipeableCardProps) {
    const x = useMotionValue(0);
    const rotate = useTransform(x, [-220, 220], [-9, 9]);
    const opacityRead = useTransform(x, [20, 140], [0, 1]);
    const opacityKeep = useTransform(x, [-140, -20], [1, 0]);

    const onDragEnd = (_: unknown, info: PanInfo) => {
        const { offset, velocity } = info;
        if (Math.abs(offset.x) > 160 || (Math.abs(velocity.x) > 600 && Math.abs(offset.x) > 40)) {
            onAction(offset.x > 0 ? 'read' : 'keep');
        }
    };

    const scale = 1 - index * 0.05;
    const y = index * 16;

    return (
        <motion.div
            className={`absolute inset-0 rounded-3xl origin-bottom ${isTop ? 'cursor-grab active:cursor-grabbing touch-pan-y' : ''}`}
            style={{ x, rotate, zIndex: 100 - index, boxShadow: 'var(--shadow-float)' }}
            drag={isTop ? 'x' : false}
            dragSnapToOrigin
            dragElastic={0.9}
            onDragEnd={onDragEnd}
            initial={{ scale, y }}
            animate={{ scale, y }}
            exit={{ opacity: 0, scale: 0.92, transition: { duration: 0.18 } }}
            aria-hidden={!isTop}
        >
            {isTop && (
                <>
                    <motion.div style={{ opacity: opacityRead }} className="absolute inset-0 z-50 flex items-center justify-center pointer-events-none rounded-3xl bg-nature/15">
                        <div className="border-4 border-nature text-nature font-black text-3xl uppercase tracking-widest px-4 py-2 rounded-lg -rotate-12 bg-carbon-light/80">
                            Lu
                        </div>
                    </motion.div>
                    <motion.div style={{ opacity: opacityKeep }} className="absolute inset-0 z-50 flex items-center justify-center pointer-events-none rounded-3xl bg-nature/15">
                        <div className="border-4 border-nature text-nature font-black text-3xl uppercase tracking-widest px-4 py-2 rounded-lg rotate-12 bg-carbon-light/80">
                            Plus tard
                        </div>
                    </motion.div>
                </>
            )}
            <FocusCard article={article} isTop={isTop} />
        </motion.div>
    );
}

interface HistoryEntry {
    index: number;
    article: Article;
    action: Action;
    savedAt?: string;
}

export function FocusCardStack({ articles, onExit }: FocusCardStackProps) {
    const { saveRead, saveLater } = useArticleActions();
    const [currentIndex, setCurrentIndex] = useState(0);
    const [reading, setReading] = useState(false);
    const [history, setHistory] = useState<HistoryEntry[]>([]);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const [announce, setAnnounce] = useState('');
    const locked = useRef(false);
    const mounted = useRef(false);
    useEffect(() => {
        mounted.current = true;
        return () => { mounted.current = false; };
    }, []);

    const top = articles[currentIndex];
    const visible = articles.slice(currentIndex, currentIndex + 3);

    const act = useCallback(async (action: Action | 'undo') => {
        const last = history.at(-1);
        const undoing = action === 'undo';
        const article = undoing ? last?.article : top;
        if (!article || locked.current) return;
        locked.current = true;
        setBusy(true);
        setError('');
        const id = article.id;
        try {
            let savedAt: string | undefined;
            if (action === 'keep') {
                const result = await saveLater({ id, on: true, prev: article.later_at });
                // Keep microseconds exactly as received. Never undo someone else's save.
                if (result.changed && result.later_at) savedAt = result.later_at;
            } else if (action === 'read' || last?.action === 'read') {
                await saveRead({ id, feedId: article.feed_id, read: undoing ? article.is_read : true });
            } else if (last?.savedAt) {
                await saveLater({ id, on: false, expected: last.savedAt, prev: last.savedAt });
            }
            if (!mounted.current) return;
            if (action === 'undo' && last) {
                setHistory(history.slice(0, -1));
                setCurrentIndex(last.index);
                setAnnounce('Retour à la carte précédente');
            } else if (action !== 'undo') {
                setHistory([...history, { index: currentIndex, article, action, savedAt }]);
                setAnnounce(action === 'read' ? `« ${article.title} » marqué comme lu` : `« ${article.title} » gardé pour plus tard`);
                setCurrentIndex(currentIndex + 1);
                if (currentIndex + 1 >= articles.length) setReading(false);
            }
        } catch (e) {
            if (!mounted.current) return;
            setReading(false);
            if (e instanceof ApiError && e.status === 404) {
                if (undoing) setHistory(history.slice(0, -1));
                else setCurrentIndex(currentIndex + 1);
                setError('Cet article a été supprimé.');
            } else {
                setError(undoing ? 'Annulation impossible. Réessayez.' : 'Action non confirmée. Réessayez.');
            }
        } finally {
            locked.current = false;
            if (mounted.current) setBusy(false);
        }
    }, [articles.length, currentIndex, history, saveLater, saveRead, top]);

    const undo = useCallback(() => { void act('undo'); }, [act]);

    // Keyboard: ← keep, → read, Entrée/o read it, u/Backspace undo, Échap quit.
    useEffect(() => {
        if (reading) return;
        const onKey = (e: KeyboardEvent) => {
            if (e.ctrlKey || e.metaKey || e.altKey) return;
            switch (e.key) {
                case 'ArrowRight':
                    act('read');
                    break;
                case 'ArrowLeft':
                    act('keep');
                    break;
                case 'Enter':
                case 'o':
                    if (!top || locked.current || (e.target as HTMLElement).tagName === 'BUTTON') return;
                    setReading(true);
                    break;
                case 'u':
                case 'Backspace':
                    undo();
                    break;
                case 'Escape':
                    onExit?.();
                    break;
                default:
                    return;
            }
            e.preventDefault();
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [reading, act, undo, onExit, top]);

    if (!top) {
        return <FocusEmptyState complete onBack={onExit} onUndo={history.length ? undo : undefined} busy={busy} error={error} />;
    }

    return (
        <div className="relative w-full h-full flex flex-col items-center justify-center gap-5">
            <p className="sr-only" aria-live="polite">{announce}</p>

            {error && <p role="alert" className="text-sm text-danger text-center">{error}</p>}
            {busy && <span role="status" className="sr-only">Enregistrement…</span>}
            {/* Progress through the deck */}
            <div className="w-full max-w-md flex flex-col items-center gap-2">
                <p className="text-xs text-paper-muted tabular-nums">
                    {currentIndex + 1} sur {articles.length}
                </p>
                <div className="w-full h-1 rounded-full bg-line overflow-hidden" aria-hidden="true">
                    <div
                        className="h-full rounded-full bg-nature transition-[width] duration-300"
                        style={{ width: `${Math.round((currentIndex / articles.length) * 100)}%` }}
                    />
                </div>
            </div>

            {/* Stack */}
            <div className="relative w-full max-w-md flex-1 max-h-[580px] min-h-[340px] mb-9">
                <AnimatePresence mode="popLayout" initial={false}>
                    {visible.map((article, i) => (
                        <SwipeableCard key={article.id} article={article} index={i} isTop={i === 0} onAction={act} />
                    ))}
                </AnimatePresence>
            </div>

            {/* Controls (every gesture has a labelled button equivalent) */}
            <div className="flex justify-center items-start gap-3 sm:gap-5 pb-[max(1rem,env(safe-area-inset-bottom))]">
                <button
                    disabled={busy}
                    onClick={() => act('keep')}
                    className="flex flex-col items-center gap-1.5 text-xs font-semibold text-nature"
                    title="Garder pour plus tard (←)"
                >
                    <span className="w-[60px] h-[60px] rounded-full border-2 border-nature flex items-center justify-center hover:bg-nature hover:text-on-nature transition-colors">
                        <Icon name="clock" size={26} strokeWidth={2} />
                    </span>
                    Plus tard
                </button>
                <button
                    onClick={undo}
                    disabled={!history.length || busy}
                    className="pt-1.5 flex flex-col items-center gap-1.5 text-xs font-semibold text-paper-muted disabled:opacity-40"
                    title="Annuler (u)"
                >
                    <span className="w-12 h-12 rounded-full border border-line bg-carbon-light text-paper-white flex items-center justify-center">
                        <Icon name="undo" size={20} strokeWidth={2} />
                    </span>
                    Annuler
                </button>
                <button
                    disabled={busy}
                    onClick={() => setReading(true)}
                    className="pt-1.5 flex flex-col items-center gap-1.5 text-xs font-semibold text-paper-muted"
                    title="Lire l’article (Entrée)"
                >
                    <span className="w-12 h-12 rounded-full border border-line bg-carbon-light text-paper-white flex items-center justify-center">
                        <Icon name="book" size={20} strokeWidth={1.9} />
                    </span>
                    Lire
                </button>
                <button
                    disabled={busy}
                    onClick={() => act('read')}
                    className="flex flex-col items-center gap-1.5 text-xs font-semibold text-nature"
                    title="Marquer comme lu (→)"
                >
                    <span className="w-[60px] h-[60px] rounded-full bg-nature text-on-nature flex items-center justify-center hover:bg-nature-light transition-colors">
                        <Icon name="check" size={28} strokeWidth={2.4} />
                    </span>
                    Lu
                </button>
            </div>

            {reading && (
                <Reader
                    key={top.id}
                    article={top}
                    next={articles[currentIndex + 1]}
                    hasPrev={false}
                    backLabel="Mode Focus"
                    onClose={() => setReading(false)}
                    onNext={() => { void act('read'); }}
                />
            )}
        </div>
    );
}

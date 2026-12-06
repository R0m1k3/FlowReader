import { useEffect, useRef, useState } from 'react';
import { Icon } from './Icon';

interface ToastProps {
    message: string;
    /** Optional action ("Annuler"). */
    actionLabel?: string;
    onAction?: () => void;
    onClose: () => void;
    /** Auto-dismiss delay; the countdown pauses (and restarts) while the pointer or focus is on the toast. */
    duration?: number;
}

/**
 * Short-lived notice at the bottom of the screen, announced politely to
 * screen readers. Escape closes it; its buttons are reachable by keyboard.
 */
export function Toast({ message, actionLabel, onAction, onClose, duration = 10_000 }: ToastProps) {
    const ref = useRef<HTMLDivElement>(null);
    const closeRef = useRef(onClose);
    const [paused, setPaused] = useState(false);

    useEffect(() => {
        closeRef.current = onClose;
    });

    // A new message restarts the countdown.
    useEffect(() => {
        if (paused) return;
        const t = window.setTimeout(() => closeRef.current(), duration);
        return () => window.clearTimeout(t);
    }, [paused, duration, message]);

    useEffect(() => {
        const onKey = (e: KeyboardEvent) => {
            if (e.key !== 'Escape' || e.defaultPrevented) return;
            e.preventDefault();
            closeRef.current();
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, []);

    return (
        <div
            ref={ref}
            role="status"
            aria-live="polite"
            aria-atomic="true"
            onMouseEnter={() => setPaused(true)}
            onMouseLeave={() => setPaused(ref.current?.contains(document.activeElement) ?? false)}
            onFocus={() => setPaused(true)}
            onBlur={(e) => {
                if (!ref.current?.contains(e.relatedTarget as Node | null)) setPaused(false);
            }}
            className="fixed bottom-[max(1rem,env(safe-area-inset-bottom))] left-1/2 -translate-x-1/2 z-[70] flex items-center gap-3 max-w-[calc(100vw-2rem)] pl-5 pr-2 py-2 rounded-full surface-card animate-rise"
        >
            <span className="text-sm text-paper-white truncate">{message}</span>
            {actionLabel && onAction && (
                <button type="button" className="btn-primary !min-h-9 !px-4 shrink-0" onClick={onAction}>
                    {actionLabel}
                </button>
            )}
            <button type="button" className="tool-btn !w-9 !h-9 shrink-0" onClick={onClose} aria-label="Fermer" title="Fermer (Échap)">
                <Icon name="close" size={16} />
            </button>
        </div>
    );
}

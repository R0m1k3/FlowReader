import { feedColor } from '../lib/feedColor';

interface FeedAvatarProps {
    /** Stable key for the color (the feed id). */
    id: string;
    title?: string;
    size?: number;
    /** Overrides the feed colour (background), e.g. on a coloured surface. */
    color?: string;
    /** Overrides the initial's colour. */
    textColor?: string;
    className?: string;
}

/** Colored initial standing in for a feed's icon (no third-party favicon request). */
export function FeedAvatar({ id, title, size = 20, color, textColor, className = '' }: FeedAvatarProps) {
    const initial = (title || '?').trim().charAt(0).toUpperCase();
    const c = feedColor(id);
    return (
        <span
            aria-hidden="true"
            className={`inline-flex items-center justify-center shrink-0 font-bold leading-none select-none ${className}`}
            style={{
                width: size,
                height: size,
                borderRadius: Math.round(size * 0.3),
                fontSize: Math.round(size * 0.55),
                background: color ?? c.base,
                color: textColor ?? c.text,
            }}
        >
            {initial}
        </span>
    );
}

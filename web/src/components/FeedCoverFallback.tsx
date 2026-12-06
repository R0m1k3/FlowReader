import { feedColor } from '../lib/feedColor';
import { FeedAvatar } from './FeedAvatar';

interface FeedCoverFallbackProps {
    feedId: string;
    feedTitle?: string;
    /** Used for the initial when the feed has no title. */
    title: string;
    /** `cover`: magazine card (initial + feed chip). `thumb`: list thumbnail (initial only). */
    variant?: 'cover' | 'thumb';
    className?: string;
}

/**
 * Cover drawn from the feed's colours when an article has no usable image
 * (no third-party fallback request). Decorative: the feed name is already
 * given in text next to it.
 */
export function FeedCoverFallback({ feedId, feedTitle, title, variant = 'cover', className = '' }: FeedCoverFallbackProps) {
    const c = feedColor(feedId);
    const initial = (feedTitle || title).trim().charAt(0).toUpperCase();
    const background = `linear-gradient(135deg, ${c.base} 0%, ${c.soft} 100%)`;

    if (variant === 'thumb') {
        return (
            <span aria-hidden="true" className={`flex items-center justify-center select-none ${className}`} style={{ background, color: c.text }}>
                <span className="font-serif text-[22px] font-semibold leading-none opacity-90">{initial}</span>
            </span>
        );
    }

    return (
        <div aria-hidden="true" className={`relative w-full h-full overflow-hidden select-none ${className}`} style={{ background }}>
            <span
                className="absolute right-[6%] -bottom-[14%] font-serif font-medium leading-none tracking-[-0.04em] opacity-25 text-[9rem]"
                style={{ color: c.text }}
            >
                {initial}
            </span>
            <span className="absolute left-3 bottom-3 max-w-[calc(100%-1.5rem)] inline-flex items-center gap-1.5 h-7 pl-[5px] pr-2.5 rounded-full bg-carbon-light/90 text-paper-white text-xs font-semibold">
                <FeedAvatar id={feedId} title={feedTitle || title} size={18} />
                <span className="truncate">{feedTitle || 'Journal'}</span>
            </span>
        </div>
    );
}

// Feed identity colours. Every swatch keeps white text above 4.5:1.
const SWATCHES = ['#A4532E', '#5B4BA6', '#2E5E9E', '#2F6F4E', '#2B7A78', '#8A5A0E', '#4B5563', '#9C3D54'];

export interface FeedColor {
    /** Main hue: avatar background, start of the cover gradient. */
    base: string;
    /** Close hue: end of the cover gradient (the base blended into the app surface). */
    soft: string;
    /** Readable text on `base`. */
    text: string;
}

/** Deterministic string hash, identical across renders and sessions. */
function hash(key: string) {
    let h = 0;
    for (let i = 0; i < key.length; i++) h = (h * 31 + key.charCodeAt(i)) | 0;
    return Math.abs(h);
}

/** Colour pair and text colour of a feed, derived from its id. */
export function feedColor(id: string): FeedColor {
    const base = SWATCHES[hash(id) % SWATCHES.length];
    return {
        base,
        soft: `color-mix(in oklab, ${base} 55%, var(--color-carbon))`,
        text: '#FFFFFF',
    };
}

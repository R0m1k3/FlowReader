// Formatters are built once: constructing Intl objects per render is costly in long lists.
const shortDate = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
const shortDateYear = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' });

/** Short date, with the year when it isn't the current one. */
function shortWithYear(d: Date) {
    return d.getFullYear() === new Date().getFullYear() ? shortDate.format(d) : shortDateYear.format(d);
}
const longDate = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
const relative = new Intl.RelativeTimeFormat('fr', { numeric: 'auto' });
const monthYear = new Intl.DateTimeFormat('fr-FR', { month: 'long', year: 'numeric' });
const weekdayDayMonth = new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });

export function formatShort(iso?: string) {
    return iso ? shortWithYear(new Date(iso)) : '';
}

export function formatLong(iso?: string) {
    return iso ? longDate.format(new Date(iso)) : '';
}

/** "il y a 5 min", "hier"… falling back to a short date after a week. */
export function formatRelative(iso?: string) {
    if (!iso) return '';
    const diff = (new Date(iso).getTime() - Date.now()) / 1000;
    const abs = Math.abs(diff);
    if (abs < 60) return "à l'instant";
    if (abs < 3600) return relative.format(Math.round(diff / 60), 'minute');
    if (abs < 86400) return relative.format(Math.round(diff / 3600), 'hour');
    if (abs < 7 * 86400) return relative.format(Math.round(diff / 86400), 'day');
    return shortWithYear(new Date(iso));
}

export function readingTimeLabel(minutes?: number) {
    return `${Math.max(1, minutes ?? 1)} min`;
}

/** Whole local calendar days between `d` and today (0 = today, 1 = yesterday). */
function localDaysAgo(d: Date) {
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const day = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
    return Math.round((today - day) / 86_400_000);
}

/**
 * Day group of a list date, in the local time zone: "Aujourd'hui", "Hier",
 * "Cette semaine" (up to 7 days), then the month ("Novembre 2026").
 */
export function dayGroupLabel(iso: string) {
    const d = new Date(iso);
    const days = localDaysAgo(d);
    if (days <= 0) return 'Aujourd’hui';
    if (days === 1) return 'Hier';
    if (days <= 7) return 'Cette semaine';
    const label = monthYear.format(d);
    return label.charAt(0).toUpperCase() + label.slice(1);
}

/** "dimanche 6 décembre" */
export function formatWeekdayLong(d: Date = new Date()) {
    return weekdayDayMonth.format(d);
}

/** Minutes as a reading duration: "45 min", "2 h", "2 h 10". */
export function formatDuration(minutes: number) {
    if (minutes < 60) return `${minutes} min`;
    const h = Math.floor(minutes / 60);
    const m = minutes % 60;
    return m ? `${h} h ${String(m).padStart(2, '0')}` : `${h} h`;
}

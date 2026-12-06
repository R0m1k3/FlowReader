interface DateGroupHeaderProps {
    id: string;
    label: string;
    className?: string;
}

/** Sticky day heading of the article list ("Aujourd’hui", "Hier"…). */
export function DateGroupHeader({ id, label, className = '' }: DateGroupHeaderProps) {
    return (
        <h2 id={id} className={`date-group ${className}`}>
            {label}
        </h2>
    );
}

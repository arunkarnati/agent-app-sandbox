interface EventTimelineProps {
  events: string[];
  selectedIndex: number;
  onSelect: (index: number) => void;
  ariaLabel: string;
  emptyMessage?: string;
  listClassName?: string;
}

export function EventTimeline({
  events,
  selectedIndex,
  onSelect,
  ariaLabel,
  emptyMessage,
  listClassName,
}: EventTimelineProps) {
  return (
    <section aria-label="Event timeline">
      <h3 className="mb-2 text-sm font-semibold text-slate-900">Event timeline</h3>
      {events.length > 0 && (
        <ol
          className={`flex flex-wrap gap-2 ${listClassName ?? ""}`}
          aria-label={ariaLabel}
        >
          {events.map((event, index) => {
            const isSelected = index === selectedIndex;

            return (
              <li key={`${event}-${index}`}>
                <button
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => onSelect(index)}
                  className={`rounded-full px-3 py-1 text-xs ${
                    isSelected
                      ? "bg-indigo-700 text-white"
                      : "bg-indigo-50 text-indigo-800 hover:bg-indigo-100"
                  }`}
                >
                  {index + 1}. {event}
                </button>
              </li>
            );
          })}
        </ol>
      )}
      {events.length === 0 && emptyMessage ? (
        <p className="text-sm text-slate-500">{emptyMessage}</p>
      ) : null}
    </section>
  );
}

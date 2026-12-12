"use client";
/** Trends range picker (7, 30, 90 days, month) and, in month view, the month stepper. */

/** @param {{ t: any }} props  t = useTrends() */
export default function TrendControls({ t }) {
  const month = t.choice.range === "month";
  return (
    <div className="flex flex-col gap-2">
      <div role="radiogroup" aria-label="Range" className="seg w-full">
        {t.ranges.map((r) => (
          <button
            key={r.key}
            type="button"
            role="radio"
            aria-checked={t.choice.range === r.key}
            onClick={() => t.setRange(r.key)}
          >
            {r.label}
          </button>
        ))}
      </div>
      {month ? (
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            className="btn btn--small min-w-[44px]"
            aria-label="Previous month"
            onClick={() => t.shiftMonth(-1)}
          >
            ‹
          </button>
          <h2 className="text-sm font-semibold" aria-live="polite">
            {t.range.label}
          </h2>
          <button
            type="button"
            className="btn btn--small min-w-[44px]"
            aria-label="Next month"
            disabled={!t.canNextMonth}
            onClick={() => t.shiftMonth(1)}
          >
            ›
          </button>
        </div>
      ) : (
        <h2 className="text-sm font-semibold">{t.range.label}</h2>
      )}
    </div>
  );
}

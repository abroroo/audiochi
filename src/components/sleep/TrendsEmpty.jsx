"use client";
/** Trends `tooLittleData` (07): nights so far against the 3 needed, and a wider range. */

/** @param {{ v: any, onRange: (key: string) => void }} props  v = trendsView() */
export default function TrendsEmpty({ v, onRange }) {
  const pct = Math.round((Math.min(v.have, v.need) / v.need) * 100);
  return (
    <section
      aria-labelledby="empty-h"
      className="flex flex-col gap-3 border border-[var(--line)] p-4"
    >
      <h2 id="empty-h" className="text-base font-semibold">
        Record {v.need} nights to see trends
      </h2>
      <div
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={v.need}
        aria-valuenow={v.have}
        aria-label="Nights recorded"
        className="h-2 w-full bg-white/10"
      >
        <div className="h-2 bg-[var(--accent)]" style={{ width: `${pct}%` }} />
      </div>
      <p className="text-sm text-white/70">{v.text}</p>
      <p className="text-xs text-white/50">
        Trends compare nights with each other, so one or two are not enough to show anything honest.
        Short recordings (under 15 minutes) do not count.
      </p>
      {v.wider.map((r) => (
        <button key={r.key} type="button" className="btn" onClick={() => onRange(r.key)}>
          Show {r.label}
        </button>
      ))}
    </section>
  );
}

"use client";
/** Data quality (08: always visible): coverage, every gap with its cause, floor, unknowns. */

const LEVEL = { good: "text-emerald-300", fair: "text-amber-200", poor: "text-red-300" };

/** @param {{ quality: any }} props  quality = reportView().quality */
export default function QualityBox({ quality: q }) {
  return (
    <section aria-labelledby="quality" className="border border-[var(--line)] p-3">
      <h2 id="quality" className="panel-label flex justify-between">
        <span>Data quality</span>
        <span className={LEVEL[q.level]}>{q.levelText}</span>
      </h2>
      <dl className="mt-2 grid grid-cols-[auto,1fr] gap-x-3 gap-y-1 text-xs">
        {q.rows.map((r) => (
          <div key={r.label} className="contents">
            <dt className="text-white/50">{r.label}</dt>
            <dd className="text-right font-mono tabular-nums text-white/85">{r.value}</dd>
          </div>
        ))}
      </dl>
      {q.notes.map((n) => (
        <p key={n} className="mt-2 text-xs text-amber-100/90">
          {n}
        </p>
      ))}
      <h3 className="panel-label mt-3">Not listening</h3>
      {q.shortGaps && <p className="mt-1 text-xs text-white/60">{q.shortGaps}</p>}
      {q.gaps.length === 0 ? (
        !q.shortGaps && (
          <p className="mt-1 text-xs text-white/60">No gaps: listened the whole time.</p>
        )
      ) : (
        <ul className="mt-1 flex flex-col gap-1 text-xs" aria-label="Gaps">
          {q.gaps.map((g) => (
            <li key={g.key} className="flex flex-wrap justify-between gap-x-3">
              <span className="font-mono tabular-nums">
                {g.time} <span className="text-white/50">({g.duration})</span>
              </span>
              <span className="text-white/65">{g.cause}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

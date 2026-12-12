"use client";
/**
 * Tag effects (07 "Trends", 08): per tag, the difference in the usual value between nights
 * with and without it, with its 95 % range as a bar around zero. Tags with too few nights on
 * either side are greyed out with "needs more nights" (tagGated). Associated, not proven.
 */

const DIM = "bg-white/40";

/** @param {{ e: any }} props  e = effectsView() */
export default function TagEffects({ e }) {
  return (
    <section aria-labelledby="fx-h" className="flex flex-col gap-2">
      <h2 id="fx-h" className="panel-label">
        Tags · {e.label.toLowerCase()}
      </h2>
      <p className="text-xs text-white/55">{e.note}</p>
      {e.empty ? (
        <p className="text-sm text-white/70">
          No tagged nights in this range. Add tags when you start a night or from a night&apos;s
          report.
        </p>
      ) : (
        <ul className="flex flex-col divide-y divide-[var(--line)] border-y border-[var(--line)]">
          {e.rows.map((r) => (
            <li key={r.key} className={`flex flex-col gap-1 py-2.5 ${r.gated ? "opacity-50" : ""}`}>
              <div className="flex items-baseline justify-between gap-3 text-sm">
                <span className="font-medium">{r.name}</span>
                <span className={r.clear ? "text-[var(--accent)]" : "text-white/75"}>{r.text}</span>
              </div>
              <span className="text-xs text-white/50">{r.sub}</span>
              {r.bar && (
                <div className="relative mt-1 h-3" aria-hidden="true">
                  <div className="absolute inset-x-0 top-1/2 h-px bg-white/15" />
                  <div className="absolute inset-y-0 left-1/2 w-px bg-white/40" />
                  <div
                    className={`absolute top-1 h-1 ${r.clear ? "bg-[var(--accent)]" : DIM}`}
                    style={{
                      left: `${r.bar.lo}%`,
                      width: `${Math.max(0.5, r.bar.hi - r.bar.lo)}%`,
                    }}
                  />
                  <div
                    className="absolute top-0 h-3 w-0.5 bg-white"
                    style={{ left: `calc(${r.bar.mid}% - 1px)` }}
                  />
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
      {e.axis && (
        <div
          className="flex justify-between font-mono text-[10px] text-white/45"
          aria-hidden="true"
        >
          <span>{e.axis.left}</span>
          <span>0</span>
          <span>
            {e.axis.right} {e.axis.unit}
          </span>
        </div>
      )}
    </section>
  );
}

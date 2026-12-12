"use client";
/**
 * One metric over the range (07 "Trends"): metric chips, nightly dots (hollow = left out),
 * the 7-night rolling median over its middle-half band, day strip, detection updates, the
 * low-coverage toggle, a text summary for screen readers and a table toggle.
 */
import { useId } from "react";
import TrendSvg from "./TrendSvg";

const NOTE = "flex items-start justify-between gap-3 border border-amber-400/30 px-3 py-2";

/** @param {{ t: any, v: any }} props  t = useTrends(), v = trendsView() */
export default function TrendChart({ t, v }) {
  const id = useId();
  return (
    <section aria-labelledby={`${id}h`} className="flex flex-col gap-3">
      <h2 id={`${id}h`} className="panel-label">
        Night by night
      </h2>
      <div role="group" aria-label="Metric" className="flex flex-wrap gap-2">
        {t.metrics.map((m) => (
          <button
            key={m.key}
            type="button"
            className="chip"
            aria-pressed={v.metric === m.key}
            onClick={() => t.setMetric(m.key)}
          >
            {m.label}
          </button>
        ))}
      </div>
      <p id={`${id}s`} className="text-sm text-white/80">
        {v.summary}
      </p>
      <TrendSvg c={v.chart} summaryId={`${id}s`} changes={!!v.changesText} />
      {v.lowQuality && (
        <div className={NOTE}>
          <p className="text-xs text-amber-100/90">{v.poorText}</p>
          <button
            type="button"
            className="chip shrink-0"
            aria-pressed={t.choice.includePoor}
            onClick={t.toggleIncludePoor}
          >
            Count them
          </button>
        </div>
      )}
      {v.shortText && <p className="text-xs text-white/50">{v.shortText}</p>}
      <details className="text-sm">
        <summary className="flex min-h-[44px] cursor-pointer items-center text-white/70">
          Show as a table
        </summary>
        <table className="w-full text-left text-xs">
          <tbody>
            {v.table.map((r) => (
              <tr key={r.key} className="border-t border-[var(--line)]">
                <td className="py-1.5 pr-2">{r.date}</td>
                <td className="py-1.5 pr-2 font-mono tabular-nums">{r.value}</td>
                <td className="py-1.5 text-white/50">{r.note}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </section>
  );
}

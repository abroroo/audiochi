"use client";
/** Report header, text summary, honesty notes and the six tiles (07, 08). */
import StatTile from "./StatTile";

/** @param {{ report: any }} props  report = reportView() */
export default function ReportSummary({ report: r }) {
  return (
    <section aria-labelledby="report-title" className="flex flex-col gap-3">
      <div>
        <h2 id="report-title" className="text-lg font-semibold tracking-tight">
          {r.title}
        </h2>
        <p className="font-mono text-xs text-white/55">
          {r.range} · {r.duration}
          {r.sessionsNote && ` · ${r.sessionsNote}`}
        </p>
      </div>
      {r.partialNote && (
        <p className="border border-amber-400/40 px-3 py-2 text-sm text-amber-100">
          {r.partialNote}. Gaps are listed under data quality.
        </p>
      )}
      {r.shortText && <p className="text-sm text-white/75">{r.shortText}</p>}
      {r.emptyText && <p className="text-sm text-white/75">{r.emptyText}</p>}
      {!r.short && (
        <div className="text-sm leading-relaxed text-white/80">
          {r.text.map((t) => (
            <p key={t}>{t}</p>
          ))}
        </div>
      )}
      {!r.short && (
        <dl className="grid grid-cols-2 gap-2">
          {r.tiles.map((t) => (
            <StatTile key={t.key} label={t.label} value={t.value} unit={t.unit} usual={t.usual} />
          ))}
        </dl>
      )}
      {!r.short && r.usualNote && <p className="-mt-1 text-[11px] text-white/45">{r.usualNote}</p>}
    </section>
  );
}

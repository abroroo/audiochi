"use client";
/**
 * Month view (07 "Trends"): a calendar of the month, each recorded day a link to its night
 * with the metric's value. Shade = value against the month's highest; dashed border = low
 * coverage (left out of medians); dimmed = still to come.
 */
import Link from "next/link";

const base = "flex min-h-[48px] min-w-0 flex-col justify-between p-1 text-left";

/** @param {{ c: any }} props */
function Cell({ c }) {
  if (c.blank) return <div aria-hidden="true" />;
  const border =
    c.state === "poor" ? "border border-dashed border-white/40" : "border border-[var(--line)]";
  const body = (
    <>
      <span className="text-[10px] text-white/55">{c.day}</span>
      <span className="truncate text-center font-mono text-[11px] tabular-nums text-white">
        {c.state === "short" ? "·" : c.value}
      </span>
    </>
  );
  const style = { background: c.alpha ? `rgba(251,146,60,${c.alpha.toFixed(2)})` : undefined };
  if (!c.href) {
    return (
      <div
        className={`${base} ${border} ${c.state === "future" ? "opacity-30" : ""}`}
        aria-label={c.label}
        role="img"
      >
        {body}
      </div>
    );
  }
  return (
    <Link href={c.href} className={`${base} ${border}`} style={style} aria-label={c.label}>
      {body}
    </Link>
  );
}

/** @param {{ grid: any, weekdays: string[] }} props  grid = monthGrid() */
export default function MonthGrid({ grid, weekdays }) {
  return (
    <section aria-label="Month" className="flex flex-col gap-1">
      <div className="grid grid-cols-7 gap-0.5" aria-hidden="true">
        {weekdays.map((d, i) => (
          <span key={i} className="text-center font-mono text-[10px] text-white/45">
            {d}
          </span>
        ))}
      </div>
      {grid.weeks.map((w) => (
        <div key={w[0].key} className="grid grid-cols-7 gap-0.5">
          {w.map((c) => (
            <Cell key={c.key} c={c} />
          ))}
        </div>
      ))}
      <p className="text-[11px] text-white/55">
        {grid.recorded} nights recorded. Darker = higher; dashed = low coverage; · = too short.
      </p>
    </section>
  );
}

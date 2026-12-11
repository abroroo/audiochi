"use client";
/** Recent nights (07 "Home": last night card and links to every night). */
import Link from "next/link";

const QUALITY = { good: "good data", fair: "fair data", poor: "poor data" };

/**
 * @param {{ nights: any[]|null, score?: { text: string, quip: string }|null }} props
 *   nights null while loading; score = scoreboardView() (D31), null without labels
 */
export default function NightsList({ nights, score = null }) {
  if (nights === null) {
    return <div className="skeleton h-24" aria-label="Loading nights" />;
  }
  if (!nights.length) {
    return (
      <p className="border border-dashed border-[var(--line)] p-4 text-sm text-white/55">
        No nights yet. Your first report appears here in the morning.
      </p>
    );
  }
  const [last, ...rest] = nights;
  return (
    <section aria-labelledby="nights" className="flex flex-col gap-2">
      <h2 id="nights" className="panel-label">
        Last night
      </h2>
      <Link
        href={last.href}
        className="block border border-[var(--line)] bg-[var(--panel)] p-4 hover:border-white/30"
      >
        <span className="flex items-baseline justify-between gap-2">
          <span className="text-sm font-medium">{last.date}</span>
          <span className="font-mono text-xs text-white/55">{last.length}</span>
        </span>
        <span className="mt-1 block font-mono text-lg tabular-nums text-[var(--accent)]">
          {last.snore}
        </span>
        <span className="block text-xs text-white/60">
          {last.text} · listened {last.coverage}
          {last.quality && ` · ${QUALITY[last.quality]}`}
        </span>
      </Link>
      {score && (
        <p className="flex items-center justify-between gap-2 border border-[var(--line)] p-3">
          <span className="font-mono text-xs text-white/75">{score.text}</span>
          <span className="shrink-0 text-xs text-[var(--accent)]">{score.quip}</span>
        </p>
      )}
      {rest.length > 0 && (
        <ul
          className="divide-y divide-[var(--line)] border border-[var(--line)]"
          aria-label="Earlier nights"
        >
          {rest.map((n) => (
            <li key={n.nightOf}>
              <Link
                href={n.href}
                className="flex min-h-[44px] items-center justify-between gap-2 px-3 text-sm"
              >
                <span>{n.date}</span>
                <span className="truncate font-mono text-xs text-white/60">{n.snore}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

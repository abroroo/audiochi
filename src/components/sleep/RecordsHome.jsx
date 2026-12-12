"use client";
/**
 * Records-first home (07 "Home", D35): last night, the 14-night strip, this week's scoreboard,
 * earlier nights and a link to all of them. Start lives in the sticky bar below.
 */
import Link from "next/link";
import NightStrip from "./NightStrip";

/**
 * @param {{ records: { hero: any, strip: any, nightOf: string, week: string|null },
 *   nights: any[], score: any, onWrapped: (kind: string, id: string) => void }} props
 */
export default function RecordsHome({ records, nights, score, onWrapped }) {
  const { hero, strip } = records;
  const earlier = nights.slice(1, 7);
  return (
    <div className="flex flex-col gap-6">
      <section aria-labelledby="last-night">
        <h2 id="last-night" className="panel-label mb-2">
          Last night
        </h2>
        <Link
          href={hero.href}
          className="block border border-[var(--line)] bg-[var(--panel)] p-4 hover:border-white/30"
        >
          <span className="flex items-baseline justify-between gap-2">
            <span className="text-sm font-medium">{hero.date}</span>
            <span className="font-mono text-xs text-white/55">{hero.length}</span>
          </span>
          <span className="mt-2 flex items-baseline gap-2">
            <span className="font-mono text-4xl tabular-nums text-[var(--accent)]">
              {hero.value}
            </span>
            <span className="text-sm text-white/70">{hero.unit}</span>
          </span>
          {hero.sub && <span className="mt-1 block text-xs text-white/60">{hero.sub}</span>}
          {hero.who && (
            <span className="mt-3 block border-t border-[var(--line)] pt-2 text-sm text-white/80">
              {hero.who}
            </span>
          )}
          <span className="mt-2 block text-xs text-[var(--accent)]">Open the report →</span>
        </Link>
        <button
          type="button"
          className="btn btn--accent mt-2 w-full !min-h-[52px] text-base"
          onClick={() => onWrapped("night", records.nightOf)}
        >
          Your night, wrapped ▶
        </button>
        {records.week && (
          <button
            type="button"
            className="btn mt-2 w-full"
            onClick={() => onWrapped("week", records.week)}
          >
            Your week, wrapped ▶
          </button>
        )}
      </section>
      <NightStrip strip={strip} />
      {score && (
        <p className="flex items-center justify-between gap-2 border border-[var(--line)] p-3">
          <span className="font-mono text-xs text-white/75">{score.text}</span>
          <span className="shrink-0 text-xs text-[var(--accent)]">{score.quip}</span>
        </p>
      )}
      {earlier.length > 0 && (
        <section aria-labelledby="earlier" className="flex flex-col gap-2">
          <h2 id="earlier" className="panel-label">
            Earlier nights
          </h2>
          <ul className="divide-y divide-[var(--line)] border border-[var(--line)]">
            {earlier.map((n) => (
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
        </section>
      )}
      <Link href="/sleep/nights" className="btn">
        See all nights
      </Link>
    </div>
  );
}

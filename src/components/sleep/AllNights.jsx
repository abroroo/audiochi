"use client";
/** /sleep/nights (07 "All nights", D35): every night, newest first, 20 at a time. */
import Link from "next/link";
import useAllNights from "../../hooks/sleep/useAllNights";
import SleepShell from "./SleepShell";

export default function AllNights() {
  const a = useAllNights();
  return (
    <SleepShell title="All nights" banners={a.banners} onBanner={a.onAction}>
      <div className="flex flex-col gap-4">
        {a.error && (
          <p role="alert" className="border border-amber-400/40 p-3 text-sm text-amber-100">
            Could not read your nights.{" "}
            <button type="button" className="underline" onClick={a.retry}>
              Try again
            </button>
          </p>
        )}
        {a.nights === null && <div className="skeleton h-40" aria-label="Loading nights" />}
        {a.nights?.length === 0 && !a.error && (
          <p className="text-sm text-white/60">No nights yet.</p>
        )}
        {a.nights?.length > 0 && (
          <ul className="divide-y divide-[var(--line)] border border-[var(--line)]">
            {a.nights.map((n) => (
              <li key={n.nightOf}>
                <Link href={n.href} className="flex min-h-[56px] flex-col justify-center px-3 py-2">
                  <span className="flex items-baseline justify-between gap-2 text-sm">
                    <span className="font-medium">{n.date}</span>
                    <span className="font-mono text-xs text-[var(--accent)]">{n.snore}</span>
                  </span>
                  <span className="text-xs text-white/55">
                    {n.length} · listened {n.coverage}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
        {a.more && (
          <button type="button" className="btn" onClick={a.showMore}>
            Show more nights
          </button>
        )}
        <Link href="/sleep" className="btn text-center">
          Back to Tonight
        </Link>
      </div>
    </SleepShell>
  );
}

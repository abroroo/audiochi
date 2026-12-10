"use client";
/** Report states with no data to draw (07 "loading", "error"; a night that does not exist). */
import Link from "next/link";

export function ReportLoading() {
  return (
    <div className="sleep" aria-busy="true" aria-label="Loading the report">
      <div className="mx-auto flex max-w-xl flex-col gap-3 pt-16">
        <div className="skeleton h-6 w-1/2" />
        <div className="grid grid-cols-2 gap-2">
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="skeleton h-16" />
          ))}
        </div>
        <div className="skeleton h-40" />
      </div>
    </div>
  );
}

/** @param {{ error: string, onRetry: () => void, onExport: () => void }} props */
export function ReportError({ error, onRetry, onExport }) {
  return (
    <section role="alert" className="border border-red-400/40 p-4">
      <h2 className="text-sm font-semibold text-red-100">Could not read this night</h2>
      <p className="mt-1 break-words text-xs text-white/60">{error}</p>
      <div className="mt-3 grid grid-cols-2 gap-2">
        <button type="button" className="btn" onClick={onRetry}>
          Try again
        </button>
        <button type="button" className="btn" onClick={onExport}>
          Export data
        </button>
      </div>
    </section>
  );
}

export function ReportMissing() {
  return (
    <section className="border border-dashed border-[var(--line)] p-4 text-sm text-white/70">
      <p>There is no recording for this night.</p>
      <Link href="/sleep" className="btn mt-3 w-full">
        Back to tonight
      </Link>
    </section>
  );
}

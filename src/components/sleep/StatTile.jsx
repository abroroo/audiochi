"use client";
/** One summary number (07 "Summary tiles"): label, value, unit. */

/** @param {{ label: string, value: string, unit?: string }} props */
export default function StatTile({ label, value, unit }) {
  return (
    <div className="min-w-0 border border-[var(--line)] bg-[var(--panel)] px-3 py-2.5">
      <dt className="panel-label truncate">{label}</dt>
      <dd className="mt-1 flex items-baseline gap-1.5">
        <span className="font-mono text-xl tabular-nums text-white">{value}</span>
        {unit && <span className="truncate text-xs text-white/50">{unit}</span>}
      </dd>
    </div>
  );
}

"use client";
/** One summary number (07 "Summary tiles"): label, value, unit, and the usual value. */

/** @param {{ label: string, value: string, unit?: string, usual?: string|null }} props */
export default function StatTile({ label, value, unit, usual }) {
  return (
    <div className="min-w-0 border border-[var(--line)] bg-[var(--panel)] px-3 py-2.5">
      <dt className="panel-label truncate">{label}</dt>
      <dd className="mt-1 flex items-baseline gap-1.5">
        <span className="font-mono text-xl tabular-nums text-white">{value}</span>
        {unit && <span className="truncate text-xs text-white/50">{unit}</span>}
      </dd>
      {usual && <dd className="mt-0.5 truncate text-[11px] text-white/45">{usual}</dd>}
    </div>
  );
}

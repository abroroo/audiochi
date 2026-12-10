"use client";
/** Storage usage and persistence (06 "Quota and persistence"; 07 "Settings"). */

/** @param {{ rows: { label: string, value: string, tone?: string|null }[]|null }} props */
export default function SettingsStorage({ rows }) {
  return (
    <section aria-labelledby="storage-h" className="flex flex-col gap-2">
      <h2 id="storage-h" className="panel-label">
        Storage on this device
      </h2>
      {rows === null ? (
        <div className="skeleton h-20" aria-label="Loading storage" />
      ) : (
        <dl className="grid grid-cols-[auto,1fr] gap-x-3 gap-y-1.5 text-xs">
          {rows.map((r) => (
            <div key={r.label} className="contents">
              <dt className="text-white/50">{r.label}</dt>
              <dd
                className={`text-right ${r.tone === "warn" ? "text-amber-200" : "text-white/85"}`}
              >
                {r.value}
              </dd>
            </div>
          ))}
        </dl>
      )}
      <p className="text-xs text-white/50">
        A browser tab and the installed app keep separate data. Export and import to move it.
      </p>
    </section>
  );
}

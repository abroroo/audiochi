"use client";
/** Clip settings (07 "Settings"): how long clips are kept, and whether talk clips are kept. */

/** @param {{ s: any }} props  s = useSettings() */
export default function SettingsClips({ s }) {
  const p = s.prefs;
  return (
    <section aria-labelledby="clips-h" className="flex flex-col gap-3">
      <h2 id="clips-h" className="panel-label">
        Clips
      </h2>
      <label className="flex min-h-[44px] items-center justify-between gap-3">
        <span className="text-sm">Keep clips for</span>
        <select
          value={p.clipDays}
          onChange={(e) => s.setClipDays(e.target.value)}
          className="min-h-[44px] border border-white/20 bg-[var(--panel)] px-2 text-sm"
        >
          {s.retentionOptions.map((d) => (
            <option key={d} value={d}>
              {d} days
            </option>
          ))}
        </select>
      </label>
      <p className="-mt-2 text-xs text-white/50">Starred clips are kept until you delete them.</p>
      <label className="flex min-h-[44px] items-center justify-between gap-3">
        <span className="text-sm">
          Keep sleep-talk clips
          <span className="block text-xs text-white/50">Ask anyone else in the room first.</span>
        </span>
        <input
          type="checkbox"
          className="h-5 w-5 accent-[#fb923c]"
          checked={!!p.keepTalk}
          onChange={(e) => s.setKeepTalk(e.target.checked)}
        />
      </label>
      <Status st={s.status.clips} />
    </section>
  );
}

/** One status line under a settings section. */
export function Status({ st }) {
  if (!st) return null;
  return (
    <p
      role={st.tone === "bad" ? "alert" : "status"}
      className={`text-xs ${st.tone === "bad" ? "text-red-200" : "text-emerald-200/80"}`}
    >
      {st.text}
    </p>
  );
}

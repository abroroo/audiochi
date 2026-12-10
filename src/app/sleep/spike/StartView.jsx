"use client";
// Start screen: what the spike needs, the two opt-in experiment flags, Start, past nights.
import { useState } from "react";
import { DEFAULT_FLAGS } from "@/sleep/spike/constants";
import { formatDateTime, formatDuration } from "@/sleep/spike/format";

const FLAG_TEXT = {
  silentAudioHack: "Loop silent audio (iOS experiment; may duck the mic)",
  videoKeepAwake: "Loop a hidden muted video (NoSleep-style wake fallback)",
};

/** @param {{ spike: ReturnType<typeof import("./useSpike").default> }} props */
export default function StartView({ spike }) {
  const [flags, setFlags] = useState({ ...DEFAULT_FLAGS });
  const [busy, setBusy] = useState(false);
  const { support, orphans, sessions, error } = spike;

  async function start() {
    setBusy(true);
    await spike.start(flags);
    setBusy(false);
  }

  return (
    <section className="space-y-6">
      <header>
        <h1 className="text-xl font-semibold text-neutral-100">Sleep spike</h1>
        <p className="mt-1 text-sm text-neutral-500">
          Will this phone keep the mic alive all night? Plug it in, set brightness low, tap Start,
          leave the app open on the nightstand. In the morning, tap Stop.
        </p>
      </header>

      {support && (
        <ul className="grid grid-cols-2 gap-1 text-xs" data-testid="support">
          {Object.entries(support).map(([k, v]) => (
            <li key={k} className={v ? "text-emerald-500" : "text-amber-500"}>
              {v ? "✓" : "✗"} {k}
            </li>
          ))}
        </ul>
      )}
      {!spike.persistentStore && (
        <p className="text-sm text-amber-400">IndexedDB failed: this night will not be saved.</p>
      )}
      {orphans.map(({ session, gapStart }) => (
        <p key={session.id} className="rounded border border-amber-800 p-3 text-sm text-amber-300">
          A night was left open (page killed or reloaded). Last heartbeat{" "}
          {formatDateTime(gapStart)}; logged as a gap.{" "}
          <button className="underline" onClick={() => spike.openReport(session.id)}>See it</button>
        </p>
      ))}

      <fieldset className="space-y-2">
        <legend className="mb-1 text-sm text-neutral-400">Experiments (off by default)</legend>
        {Object.keys(DEFAULT_FLAGS).map((flag) => (
          <label key={flag} className="flex min-h-[44px] items-center gap-3 text-sm">
            <input
              type="checkbox"
              name={flag}
              checked={flags[flag]}
              onChange={(e) => setFlags((f) => ({ ...f, [flag]: e.target.checked }))}
              className="h-5 w-5"
            />
            <span>
              <code className="text-neutral-200">{flag}</code>
              <span className="block text-xs text-neutral-500">{FLAG_TEXT[flag]}</span>
            </span>
          </label>
        ))}
      </fieldset>

      {error && <p className="text-sm text-red-400" role="alert">{error}</p>}
      <button
        type="button"
        onClick={start}
        disabled={busy}
        className="h-14 w-full rounded-lg bg-indigo-600 text-lg font-semibold text-white
          disabled:opacity-50"
      >
        {busy ? "Starting…" : "Start night"}
      </button>

      {sessions.length > 0 && (
        <div>
          <div className="mb-2 flex items-center justify-between">
            <h2 className="text-sm text-neutral-400">Past nights</h2>
            <button className="text-sm text-indigo-400" onClick={() => spike.exportJson()}>
              Export all JSON
            </button>
          </div>
          <ul className="divide-y divide-neutral-900">
            {[...sessions].reverse().map((s) => (
              <li key={s.id}>
                <button
                  className="flex min-h-[44px] w-full justify-between py-2 text-left text-sm"
                  onClick={() => spike.openReport(s.id)}
                >
                  <span>{formatDateTime(s.start)}</span>
                  <span className="text-neutral-500">
                    {s.end ? formatDuration(s.end - s.start) : "open"} · {s.endReason ?? s.status}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}

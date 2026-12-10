"use client";
/**
 * Debug panel: start/pause/stop a real night with the sleep engine and watch state, level,
 * warnings, gaps, events, episodes, minutes and clips as stored in IndexedDB (M2). Shows the
 * launch-recovery offer ("Continue last night") and exports all records as JSON.
 * Developer tool only; product screens go through src/hooks/sleep (M3).
 */
import { useEffect, useRef, useState } from "react";
import { createSleepEngine } from "../../../sleep";

const time = (ms) => (ms ? new Date(ms).toLocaleTimeString() : "—");
const dur = (a, b) => (b ? `${Math.round((b - a) / 1000)} s` : "open");
const EMPTY = { sessions: [], gaps: [], events: [], episodes: [], minutes: [], clips: [] };

async function download(engine) {
  const parts = [];
  for await (const chunk of engine.data.exportJson()) parts.push(chunk);
  const url = URL.createObjectURL(new Blob(parts, { type: "application/json" }));
  const a = Object.assign(document.createElement("a"), { href: url, download: "sleep.json" });
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export default function DebugPanel() {
  const engineRef = useRef(null);
  const [, setTick] = useState(0);
  const [level, setLevel] = useState(null);
  const [label, setLabel] = useState(null);
  const [snap, setSnap] = useState(EMPTY);
  const [launch, setLaunch] = useState(null);

  useEffect(() => {
    const engine = createSleepEngine();
    engineRef.current = engine;
    let pending = false;
    const refresh = () => {
      if (pending) return;
      pending = true;
      setTimeout(() => {
        pending = false;
        setTick((t) => t + 1);
        engine.store.snapshot().then(setSnap, () => {});
      }, 500);
    };
    engine.launch().then(setLaunch, (e) => setLaunch({ error: e.message }));
    refresh();
    const offs = [
      engine.bus.onAny(refresh),
      engine.bus.on("capture/level", (l) => setLevel(l.dbfs)),
      engine.bus.on("detect/window", (w) => setLabel(w)),
    ];
    return () => {
      offs.forEach((off) => off());
      engine.dispose();
    };
  }, []);

  const engine = engineRef.current;
  if (!engine) return <main className="p-6 font-mono text-sm">Loading engine…</main>;
  const { supervisor } = engine;
  const st = supervisor.state();
  const btn = "rounded border border-neutral-600 px-3 py-2 min-h-[44px]";

  return (
    <main className="mx-auto max-w-3xl space-y-4 p-4 font-mono text-sm text-neutral-200">
      <h1 className="text-lg">Sleep engine debug</h1>
      <div className="flex flex-wrap gap-2">
        <button className={btn} onClick={() => supervisor.check()}>
          Check
        </button>
        <button className={btn} onClick={() => supervisor.start({})}>
          Start
        </button>
        <button className={btn} onClick={() => supervisor.pause()}>
          Pause
        </button>
        <button className={btn} onClick={() => supervisor.resume()}>
          Resume
        </button>
        <button className={btn} onClick={() => supervisor.stop()}>
          Stop
        </button>
        {launch?.offer && st.name === "ready" && (
          <button className={btn} onClick={() => engine.continueNight(launch.offer.sessionId)}>
            Continue last night
          </button>
        )}
        <button className={btn} onClick={() => download(engine)}>
          Export JSON
        </button>
      </div>
      <section>
        <div>
          state: <b>{st.name}</b> since {time(st.since)} {st.failure && `(failed: ${st.failure})`}
        </div>
        <div>session: {st.sessionId || "—"}</div>
        <div>
          launch:{" "}
          {launch?.error ||
            (launch?.closed?.length
              ? `closed ${launch.closed.length} killed session(s), stopped at ${time(launch.closed.at(-1).stoppedAt)}${launch.offer ? " (can continue)" : ""}`
              : "clean")}
        </div>
        <div>level: {level === null ? "—" : `${level.toFixed(1)} dBFS`}</div>
        <div>
          window:{" "}
          {label ? `${label.label} p=${label.p.toFixed(2)} snr=${label.snrDb.toFixed(1)} dB` : "—"}
        </div>
        <div>warnings: {st.warnings.map((w) => w.code).join(", ") || "none"}</div>
        <div>
          open gap: {st.gapOpen ? `${st.gapOpen.cause} since ${time(st.gapOpen.start)}` : "none"}
        </div>
        <div>
          clips: {snap.clips.length} · clips {st.clipsDisabled ? "off" : "on"} · minutes:{" "}
          {snap.minutes.length} · covered{" "}
          {Math.round(snap.minutes.reduce((s, m) => s + m.coveredSec, 0) / 60)} min
        </div>
      </section>
      <section>
        <h2 className="text-base">Gaps ({snap.gaps.length})</h2>
        {snap.gaps.map((g) => (
          <div key={g.id}>
            {time(g.start)} {g.cause} {dur(g.start, g.end)} {g.detail || ""}
          </div>
        ))}
      </section>
      <section>
        <h2 className="text-base">Episodes ({snap.episodes.length})</h2>
        {snap.episodes.map((e) => (
          <div key={e.id}>
            {time(e.start)} {dur(e.start, e.end)} onsets {e.onsets} period {e.medianPeriodSec}s
            {e.regular ? " regular" : ""}
          </div>
        ))}
      </section>
      <section>
        <h2 className="text-base">Events ({snap.events.length})</h2>
        {snap.events
          .slice(-50)
          .reverse()
          .map((e) => (
            <div key={e.id}>
              {time(e.start)} {e.cls} {dur(e.start, e.end)} p={e.peakP} {e.band}
            </div>
          ))}
      </section>
      <section>
        <h2 className="text-base">Log</h2>
        <pre className="whitespace-pre-wrap text-xs">
          {supervisor.log
            .entries()
            .filter((l) => l.level !== "debug")
            .slice(-30)
            .map((l) => `${time(l.at)} ${l.level} ${l.where}: ${l.message}`)
            .join("\n")}
        </pre>
      </section>
    </main>
  );
}

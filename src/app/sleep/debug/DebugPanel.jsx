"use client";
/**
 * M1 debug panel: start/pause/stop a real night with the sleep engine and watch state, level,
 * warnings, gaps, events, episodes and minutes, all held in memory (storage arrives in M2).
 * Developer tool only; product screens go through src/hooks/sleep (M3).
 */
import { useEffect, useRef, useState } from "react";
import { createSleepEngine } from "../../../sleep";

const time = (ms) => (ms ? new Date(ms).toLocaleTimeString() : "—");
const dur = (a, b) => (b ? `${Math.round((b - a) / 1000)} s` : "open");

export default function DebugPanel() {
  const engineRef = useRef(null);
  const [, setTick] = useState(0);
  const [level, setLevel] = useState(null);
  const [label, setLabel] = useState(null);

  useEffect(() => {
    const engine = createSleepEngine();
    engineRef.current = engine;
    let pending = false;
    const refresh = () => {
      if (pending) return;
      pending = true;
      setTimeout(() => ((pending = false), setTick((t) => t + 1)), 500);
    };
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
  const snap = engine.store.snapshot();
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
      </div>
      <section>
        <div>
          state: <b>{st.name}</b> since {time(st.since)} {st.failure && `(failed: ${st.failure})`}
        </div>
        <div>session: {st.sessionId || "—"}</div>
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
          minutes: {snap.minutes.length} · covered{" "}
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

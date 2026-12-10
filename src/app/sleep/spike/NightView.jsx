"use client";
// The night screen: pure black, dim elapsed time, one large Stop that needs a second tap so a
// sleepy brush against the screen does not end the night.
import { useEffect, useState } from "react";
import { formatElapsed } from "@/sleep/spike/format";

const CONFIRM_MS = 4000;

/** @param {{ status: any, onStop: () => Promise<void> }} props */
export default function NightView({ status, onStop }) {
  const [now, setNow] = useState(() => Date.now());
  const [armed, setArmed] = useState(false);
  const [stopping, setStopping] = useState(false);

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    if (!armed) return undefined;
    const id = setTimeout(() => setArmed(false), CONFIRM_MS);
    return () => clearTimeout(id);
  }, [armed]);

  const start = status?.session?.start ?? now;
  const audio = status?.audio;
  const ok =
    audio?.ctxState === "running" && audio?.trackReadyState === "live" && !audio?.trackMuted;

  async function tap() {
    if (!armed) return setArmed(true);
    setStopping(true);
    await onStop();
  }

  return (
    <main
      className="fixed inset-0 flex select-none flex-col items-center justify-between bg-black
        px-6 py-12 text-neutral-700"
      data-testid="night-screen"
    >
      <p className="text-xs uppercase tracking-widest">recording · keep plugged in</p>
      <div className="text-center">
        <p className="font-mono text-6xl tabular-nums text-neutral-600" data-testid="elapsed">
          {formatElapsed(now - start)}
        </p>
        <p className="mt-4 text-xs" data-testid="night-health">
          {ok ? "mic ok" : `mic ${audio?.trackMuted ? "muted" : audio?.ctxState ?? "…"}`}
          {" · "}
          {status?.wakeHeld ? "screen lock held" : "no wake lock"}
          {status?.storeErrors ? ` · ${status.storeErrors} write errors` : ""}
        </p>
      </div>
      <button
        type="button"
        onClick={tap}
        disabled={stopping}
        className={`h-40 w-40 rounded-full border text-2xl font-semibold transition-colors ${
          armed ? "border-red-900 bg-red-950 text-red-300" : "border-neutral-800 text-neutral-600"
        }`}
      >
        {stopping ? "…" : armed ? "Tap again" : "Stop"}
      </button>
    </main>
  );
}

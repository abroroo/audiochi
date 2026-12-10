"use client";
/**
 * Night screen overlay (07 "Night screen"): black, dim, one slow dot, text shifted every few
 * minutes against burn-in, warnings you can tap, Pause and a hold-to-stop button.
 */
import { useState } from "react";
import useSleepEngine from "../../hooks/sleep/useSleepEngine";
import useSessionState from "../../hooks/sleep/useSessionState";
import useNightScreen from "../../hooks/sleep/useNightScreen";
import NightControls from "./NightControls";

const DOT = { rec: "bg-red-500/70", amber: "bg-amber-400/80", dim: "bg-white/30" };

export default function NightScreen() {
  const { engine } = useSleepEngine();
  const st = useSessionState(engine);
  if (!engine) return <div className="night" />;
  return <NightView engine={engine} st={st} />;
}

function NightView({ engine, st }) {
  const n = useNightScreen({ engine, st });
  const { vm } = n;
  const [bright, setBright] = useState(false);
  const act = (w) => (w.action === "wake" ? n.keepAwake() : n.nudge());
  return (
    <div className={`night flex flex-col ${bright ? "night--bright" : ""}`} data-state={vm.mode}>
      <p className="sr-only" role="status" aria-live="polite">
        {n.message}
      </p>
      <div
        className="flex flex-1 flex-col"
        style={{ transform: `translate(${vm.offset.x}px, ${vm.offset.y}px)` }}
      >
        <button
          type="button"
          className="flex min-h-[44px] items-center gap-2 text-left text-sm disabled:cursor-default"
          onClick={vm.tapToResume ? n.nudge : undefined}
          disabled={!vm.tapToResume}
        >
          <span
            aria-hidden="true"
            className={`night-dot h-2 w-2 shrink-0 rounded-full ${DOT[vm.tone]}`}
          />
          <span>
            {vm.status}
            {vm.tapToResume && <span className="block text-xs opacity-70">Tap to resume now</span>}
          </span>
        </button>
        <ul className="mt-1 flex flex-col gap-1" aria-label="Warnings">
          {vm.warnings.map((w) => (
            <li key={w.code}>
              <button
                type="button"
                className="min-h-[44px] text-left text-xs text-amber-300/70 disabled:cursor-default"
                onClick={() => act(w)}
                disabled={!w.action}
              >
                {w.fix ? `${w.text}. ${w.fix}` : w.text}
              </button>
            </li>
          ))}
        </ul>
        <div className="flex flex-1 flex-col items-center justify-center gap-2 py-8">
          <p
            className="font-mono text-5xl tabular-nums tracking-tight"
            aria-label={`Elapsed ${vm.elapsed}`}
          >
            {vm.elapsed}
          </p>
          <p className="font-mono text-sm tabular-nums">{vm.clock}</p>
          <p className="mt-4 max-w-[16rem] text-center text-[11px] opacity-70">
            Turn the brightness down. Keep the phone plugged in and this screen open.
          </p>
        </div>
      </div>
      <NightControls vm={vm} n={n} />
      <button
        type="button"
        className="mt-2 min-h-[44px] self-center text-xs opacity-60"
        aria-pressed={bright}
        onClick={() => setBright((b) => !b)}
      >
        {bright ? "Dimmer text" : "Brighter text"}
      </button>
    </div>
  );
}

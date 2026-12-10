"use client";
/** Pause / Resume and the hold-to-stop button (07; 09 "Accidental Stop tap in the dark"). */
import useHold from "../../hooks/sleep/useHold";

/** @param {{ vm: any, n: any }} props  vm = night model, n = useNightScreen() */
export default function NightControls({ vm, n }) {
  const hold = useHold(n.stop, { holdMs: n.holdMs, disabled: !vm.canStop });
  return (
    <div className="grid grid-cols-2 gap-3">
      {vm.canResume ? (
        <button type="button" className="btn" onClick={n.resume}>
          Resume
        </button>
      ) : (
        <button type="button" className="btn" onClick={n.pause} disabled={!vm.canPause}>
          Pause
        </button>
      )}
      <button
        type="button"
        className="btn hold-btn"
        style={{ "--p": hold.progress }}
        disabled={!vm.canStop}
        aria-describedby="stop-hint"
        {...hold.handlers}
      >
        {vm.canStop ? hold.text : "Saving…"}
      </button>
      <p id="stop-hint" className="sr-only" aria-live="assertive">
        {hold.hint || "Stop: hold for a moment, or activate twice to confirm."}
      </p>
    </div>
  );
}

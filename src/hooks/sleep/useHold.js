"use client";
/** Long-press or confirm for Stop (07): timers around the pure hold reducer. */
import { useCallback, useEffect, useRef, useState } from "react";
import { HOLD_IDLE, holdLabel, holdProgress, holdReducer } from "../../sleep/view";

/**
 * @param {() => void} onConfirm
 * @param {{ holdMs: number, confirmMs?: number, disabled?: boolean }} o
 */
export default function useHold(onConfirm, { holdMs, confirmMs = 4000, disabled = false }) {
  const [s, setS] = useState(HOLD_IDLE);
  const [now, setNow] = useState(0);
  const fired = useRef(false);
  const opts = { holdMs, confirmMs };
  const send = useCallback(
    (type) => setS((cur) => holdReducer(cur, { type, at: Date.now() }, { holdMs, confirmMs })),
    [holdMs, confirmMs],
  );

  useEffect(() => {
    if (s.phase !== "holding" && s.phase !== "confirming") return undefined;
    const id = setInterval(() => {
      setNow(Date.now());
      send("tick");
    }, 50);
    return () => clearInterval(id);
  }, [s.phase, send]);

  useEffect(() => {
    if (s.phase === "done" && !fired.current) {
      fired.current = true;
      onConfirm();
    }
  }, [s.phase, onConfirm]);

  const label = holdLabel(s.phase);
  return {
    phase: s.phase,
    progress: holdProgress(s, now || Date.now(), opts.holdMs),
    text: label.text,
    hint: label.hint,
    handlers: disabled
      ? {}
      : {
          onPointerDown: (e) => {
            e.preventDefault();
            send("down");
          },
          onPointerUp: () => send("up"),
          onPointerLeave: () => send("cancel"),
          onPointerCancel: () => send("cancel"),
          onContextMenu: (e) => e.preventDefault(),
          // Keyboard and screen readers click without pointer events (detail 0).
          onClick: (e) => e.detail === 0 && send("tap"),
        },
  };
}

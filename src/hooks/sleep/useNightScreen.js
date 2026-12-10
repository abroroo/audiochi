"use client";
/**
 * The night screen (07 "Night screen"): its model at 1 Hz, polite announcements of state
 * changes, the controls, and a leave-page warning while a night is recording (09).
 */
import { useEffect, useRef, useState } from "react";
import { announce, nightView } from "../../sleep/view";
import useNow from "./useNow";

const zone = () => Intl.DateTimeFormat().resolvedOptions().timeZone;

/** @param {{ engine: any, st: any }} input */
export default function useNightScreen({ engine, st }) {
  const now = useNow(1000, true);
  const [message, setMessage] = useState("");
  const prev = useRef(st.name);

  useEffect(() => {
    const text = announce(prev.current, st.name);
    prev.current = st.name;
    if (text) setMessage(text);
  }, [st.name]);

  useEffect(() => {
    const warn = (e) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, []);

  const config = engine.config;
  const sup = engine.supervisor;
  return {
    vm: nightView({ st, now, tz: zone(), config }),
    message,
    holdMs: config.ui.stopHoldMs,
    pause: () => sup.pause(),
    resume: () => sup.resume(),
    stop: () => sup.stop(),
    keepAwake: () => engine.keepAwake(),
    nudge: () => engine.nudge(),
  };
}

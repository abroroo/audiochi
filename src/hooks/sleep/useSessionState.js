"use client";
/**
 * The supervisor's state, re-read on session, gap and storage events only (never per audio
 * window, so the night screen does not re-render 28k times a night; R8).
 */
import { useEffect, useState } from "react";

const IDLE = { name: "idle", since: 0, warnings: [], failure: null, sessionId: null };
const WATCH = /^(session|gap|store)\//;

/** @param {any|null} engine @returns {any} supervisor state() */
export default function useSessionState(engine) {
  const [st, setSt] = useState(() => engine?.supervisor.state() ?? IDLE);
  useEffect(() => {
    if (!engine) return undefined;
    const read = () => setSt(engine.supervisor.state());
    read();
    return engine.bus.onAny((type) => WATCH.test(type) && read());
  }, [engine]);
  return st;
}

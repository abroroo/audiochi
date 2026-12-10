"use client";
/** Wall-clock time that ticks every `ms` while `on` (the night screen's 1 Hz clock). */
import { useEffect, useState } from "react";

export default function useNow(ms = 1000, on = true) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!on) return undefined;
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), ms);
    return () => clearInterval(id);
  }, [ms, on]);
  return now;
}

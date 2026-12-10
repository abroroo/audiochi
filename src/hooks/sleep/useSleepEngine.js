"use client";
/** The app's sleep engine and its launch result, for every sleep hook. */
import { useEffect, useState } from "react";
import { getEngine, getLaunch, onLaunch } from "./engineStore";

/** @returns {{ engine: any|null, launch: { status: string, [k: string]: any } }} */
export default function useSleepEngine() {
  const [engine, setEngine] = useState(null);
  const [launch, setLaunch] = useState(getLaunch);
  useEffect(() => {
    const off = onLaunch(setLaunch);
    setEngine(getEngine());
    setLaunch(getLaunch());
    return off;
  }, []);
  return { engine, launch };
}

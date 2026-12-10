/**
 * One sleep engine per app (10, "Engine facade"): created on first use in the browser, kept
 * across client-side navigation between /sleep pages, launched once. The launch result
 * (resume offer, settings, eviction notice) is shared with every hook that asks.
 */
import { createSleepEngine } from "../../sleep";

let engine = null;
let launch = { status: "pending" };
const listeners = new Set();

function publish(next) {
  launch = next;
  listeners.forEach((fn) => fn(launch));
}

/** @returns {any|null} the engine, or null when the browser cannot build one */
export function getEngine() {
  if (engine || typeof window === "undefined") return engine;
  try {
    engine = createSleepEngine();
  } catch (err) {
    publish({ status: "error", error: err?.message || String(err) });
    return null;
  }
  engine.launch().then(
    (r) => publish({ status: "done", ...r }),
    (err) => publish({ status: "error", error: err?.message || String(err) }),
  );
  return engine;
}

export const getLaunch = () => launch;

/** Merge into the shared launch result (e.g. the eviction notice was dismissed). */
export const patchLaunch = (patch) => publish({ ...launch, ...patch });

/** @returns {() => void} unsubscribe */
export function onLaunch(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

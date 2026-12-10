// Builds one 30-second status sample from the live objects. Pure apart from the reads it is
// handed, so the fields stay identical between the page and tests.

/**
 * @param {{ pipeline: { takeLevel(): object, snapshot(): object },
 *   wake: { held(): boolean }, doc: { visibilityState: string },
 *   battery: { read(): Promise<{ level: number, charging: boolean } | null> } }} src
 * @returns {Promise<object>} sample fields (journal adds t, sessionId, kind)
 */
export async function collectSample({ pipeline, wake, doc, battery }) {
  const { rmsDbfs, peakDbfs, frames } = pipeline.takeLevel();
  const { ctxState, trackMuted, trackReadyState, sampleRate } = pipeline.snapshot();
  let reading = null;
  try {
    reading = await battery.read();
  } catch {
    reading = null; // battery is optional telemetry; absence is recorded as null
  }
  return {
    rmsDbfs,
    peakDbfs,
    frames,
    ctxState,
    trackMuted,
    trackReadyState,
    sampleRate,
    visibility: doc.visibilityState,
    wakeHeld: wake.held(),
    batteryLevel: reading ? reading.level : null,
    charging: reading ? reading.charging : null,
  };
}

/**
 * @param {object} s a sample
 * @param {number} flatDbfs
 * @returns {string|null} why the sample is unhealthy, or null when audio was flowing
 */
export function sampleProblem(s, flatDbfs) {
  if (s.trackReadyState === "ended" || s.trackReadyState === "none") return "ended";
  if (s.trackMuted) return "muted";
  if (s.ctxState !== "running") return s.ctxState === "interrupted" ? "interrupted" : "suspended";
  if (!s.frames) return "noFrames";
  if (s.rmsDbfs === null || s.rmsDbfs <= flatDbfs) return "flat";
  return null;
}

// Morning report for one spike session: coverage, gaps with causes, battery curve and the
// lifecycle event list, all derived from the stored samples, events and gap records.
import { ENTRY, FLAT_DBFS, MIN_FRAME_WINDOW_MS, SAMPLE_INTERVAL_MS, STALL_FACTOR }
  from "./constants";
import { sampleProblem } from "./collectSample";
import { clipGaps, mergeGaps, toSegments } from "./intervals";

/**
 * @param {object} session SpikeSession
 * @param {object[]} entries all entries of the session
 * @param {{ now?: number, intervalMs?: number, stallFactor?: number, flatDbfs?: number }} [opts]
 */
export function buildReport(session, entries, opts = {}) {
  const intervalMs = opts.intervalMs ?? SAMPLE_INTERVAL_MS;
  const stallFactor = opts.stallFactor ?? STALL_FACTOR;
  const flatDbfs = opts.flatDbfs ?? FLAT_DBFS;
  const sorted = [...entries].sort((a, b) => a.t - b.t);
  const samples = sorted.filter((e) => e.kind === ENTRY.SAMPLE);
  const events = sorted.filter((e) => e.kind === ENTRY.EVENT);
  const start = session.start;
  const lastT = sorted.length ? sorted[sorted.length - 1].t : start;
  const end = session.end ?? Math.max(lastT, opts.now ?? lastT);
  const maxStep = intervalMs * stallFactor;

  const raw = sorted
    .filter((e) => e.kind === ENTRY.GAP)
    .map((g) => ({ start: g.start, end: g.end ?? end, cause: g.cause }));
  let prev = start;
  for (const s of samples) {
    if (s.t - prev > maxStep) raw.push({ start: prev, end: s.t, cause: "noSamples" });
    else {
      const problem = sampleProblem(s, flatDbfs);
      const quiet = problem === "noFrames" || problem === "flat";
      const tooShort = quiet && s.t - prev < MIN_FRAME_WINDOW_MS;
      if (problem && !tooShort) raw.push({ start: prev, end: s.t, cause: problem });
    }
    prev = Math.max(prev, s.t);
  }
  if (end - prev > maxStep) raw.push({ start: prev, end, cause: "noSamples" });

  const gaps = mergeGaps(clipGaps(raw, start, end));
  const durationMs = Math.max(0, end - start);
  const gapMs = gaps.reduce((sum, g) => sum + (g.end - g.start), 0);
  const battery = samples
    .filter((s) => s.batteryLevel !== null && s.batteryLevel !== undefined)
    .map((s) => ({ t: s.t, level: s.batteryLevel, charging: s.charging }));

  return {
    sessionId: session.id,
    start,
    end,
    durationMs,
    coveredMs: durationMs - gapMs,
    coveragePct: durationMs ? round1((100 * (durationMs - gapMs)) / durationMs) : 0,
    gaps,
    segments: toSegments(gaps, start, end),
    battery,
    batteryDelta: battery.length > 1 ? round3(battery.at(-1).level - battery[0].level) : null,
    wakeHeldPct: pct(samples, (s) => s.wakeHeld),
    hiddenPct: pct(samples, (s) => s.visibility !== "visible"),
    sampleCount: samples.length,
    events,
    endReason: session.endReason ?? null,
    flags: session.flags ?? {},
  };
}

/** @param {object[]} list @param {(x: object) => boolean} test @returns {number|null} */
function pct(list, test) {
  return list.length ? round1((100 * list.filter(test).length) / list.length) : null;
}

const round1 = (x) => Math.round(x * 10) / 10;
const round3 = (x) => Math.round(x * 1000) / 1000;

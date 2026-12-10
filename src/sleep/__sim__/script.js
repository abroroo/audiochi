/**
 * Night scripts for simulated nights: sounds as time intervals (ms from the session start),
 * each kind with its own amplitude so the fake model can tell them apart from the PCM alone.
 */

/** Amplitude per kind (square wave) and the ESC-50 label the fake model answers with. */
export const KINDS = Object.freeze({
  snore: { amp: 0.05, label: "snoring" },
  cough: { amp: 0.1, label: "coughing" },
  bang: { amp: 0.3, label: "door wood knock" },
});
export const FLOOR_AMP = 0.002;

const MIN = 60000;

/** A train of bursts: every `periodMs` for `durMs`, from `from` to `to`. */
export function train(kind, from, to, periodMs, durMs) {
  const out = [];
  for (let t = from; t + durMs <= to; t += periodMs) out.push({ kind, start: t, end: t + durMs });
  return out;
}

/** Bursts at given offsets (irregular events). */
export function bursts(kind, offsets, durMs) {
  return offsets.map((t) => ({ kind, start: t, end: t + durMs }));
}

/**
 * Sorted interval lookup.
 * @param {{ kind: string, start: number, end: number }[]} sounds offsets in ms
 */
export function createScript(sounds) {
  const list = [...sounds].sort((a, b) => a.start - b.start);
  return {
    sounds: list,
    /** Kind sounding at offset t (ms), or null. */
    at(t) {
      let lo = 0;
      let hi = list.length - 1;
      while (lo <= hi) {
        const mid = (lo + hi) >> 1;
        if (list[mid].end <= t) lo = mid + 1;
        else if (list[mid].start > t) hi = mid - 1;
        else return list[mid].kind;
      }
      return null;
    },
  };
}

export { MIN };

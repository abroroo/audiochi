/**
 * The clip ring (05, "Ring buffers"): the last few seconds of 16 kHz Int16 PCM, and one clip job
 * at a time cut from it with pre-roll. Times map to samples through the newest block's time;
 * a jump in block times (pause, interruption) starts a new segment so pre-roll never reaches
 * across a gap. The job is copied out as soon as its samples exist, before the ring overwrites
 * them, so long events still get their first clips.maxSec seconds.
 */
import { createRingBuffer } from "../capture/ringBuffer";

/** @param {any} config */
export function createClipCapture(config) {
  const rate = config.capture.modelRate;
  const { preRollSec, maxSec, ringSlackSec } = config.clips;
  const maxN = Math.round(maxSec * rate);
  const capacity = Math.round((preRollSec + maxSec + ringSlackSec) * rate);
  const ring = createRingBuffer({ type: Int16Array, capacity });
  const buf = new Int16Array(maxN);
  const gapMs = config.capture.blockMs * 1.5;
  let lastAt = null;
  let segStart = 0;
  /** @type {{ startIdx: number, startAt: number, endIdx: number|null, n: number }|null} */
  let job = null;

  const idxAt = (t) => ring.written() - Math.round(((lastAt - t) * rate) / 1000);
  const timeAt = (idx) => lastAt - ((ring.written() - idx) * 1000) / rate;

  function copy(force) {
    if (!job || job.n !== 0) return;
    const target = job.endIdx ?? job.startIdx + maxN;
    const avail = ring.written();
    if (avail < target && !force) return;
    const n = Math.min(target, avail) - job.startIdx;
    job.n = n > 0 && ring.readAt(buf, job.startIdx, n) === n ? n : -1;
  }

  return {
    /** @param {Float32Array} pcm block samples in [-1, 1] @param {number} at block end time */
    push(pcm, at) {
      if (lastAt !== null && at - lastAt > gapMs) segStart = ring.written();
      ring.write(pcm);
      lastAt = at;
      copy(false);
    },
    /** Start a clip at time `t` (clamped to the audio still held). @returns {boolean} */
    begin(t) {
      job = null;
      if (lastAt === null) return false;
      const lo = Math.max(ring.oldest(), segStart);
      const startIdx = Math.min(Math.max(idxAt(t), lo), ring.written());
      job = { startIdx, startAt: timeAt(startIdx), endIdx: null, n: 0 };
      return true;
    },
    /** Set the clip end time (capped at clips.maxSec from its start). */
    end(t) {
      if (!job) return;
      job.endIdx = Math.min(Math.max(idxAt(t), job.startIdx), job.startIdx + maxN);
      if (job.n > 0) job.n = Math.min(job.n, job.endIdx - job.startIdx);
      copy(false);
    },
    active: () => job !== null,
    /** The job has an end and its samples are copied. */
    ready: () => !!job && job.endIdx !== null && job.n !== 0,
    /**
     * Hand over the clip and clear the job. With `force`, cut what exists now (audio stopped).
     * The samples view is reused by the next job: encode it before the next begin().
     * @returns {{ pcm: Int16Array, startAt: number, durationSec: number }|null}
     */
    take(force = false) {
      copy(force);
      const j = job;
      job = null;
      if (!j || j.n <= 0) return null;
      return { pcm: buf.subarray(0, j.n), startAt: j.startAt, durationSec: j.n / rate };
    },
    cancel() {
      job = null;
    },
  };
}

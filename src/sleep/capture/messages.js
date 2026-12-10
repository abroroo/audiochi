/**
 * Parses worklet block messages: validates them, detects dropped blocks from sequence gaps, and
 * stamps each block with a wall-clock time derived from the sample count (audio time), so a
 * throttled main thread cannot skew event times. Re-anchors to the wall clock after a rebuild
 * or when audio time drifts too far from it.
 */
import { SleepError, ERROR_CODES } from "../core/errors";

/**
 * @typedef {{ pcm: Float32Array, rms: number, peak: number, seq: number, dropped: number,
 *   at: number }} Block  `at` = wall time (ms) of the block's last sample
 */

/**
 * @param {{ config: any, clock: { now(): number } }} deps
 * @returns {{ read(data: any): Block, reset(): void,
 *   stats(): { blocks: number, blocksDropped: number, reanchors: number } }}
 */
export function createBlockReader({ config, clock }) {
  const blockSamples = Math.round((config.capture.modelRate * config.capture.blockMs) / 1000);
  const msPerSample = 1000 / config.capture.modelRate;
  const maxDriftMs = config.capture.reanchorMs;
  let lastSeq = -1;
  let anchor = null; // wall ms at sample 0
  let samples = 0;
  let blocks = 0;
  let blocksDropped = 0;
  let reanchors = 0;

  function validate(data) {
    const ok =
      data &&
      data.type === "block" &&
      Number.isInteger(data.seq) &&
      Object.prototype.toString.call(data.pcm) === "[object Float32Array]" &&
      data.pcm.length === blockSamples;
    if (!ok) throw new SleepError(ERROR_CODES.INVALID_MESSAGE, "bad worklet block message");
  }

  return {
    read(data) {
      validate(data);
      let dropped = 0;
      if (lastSeq >= 0 && data.seq > lastSeq + 1) dropped = data.seq - lastSeq - 1;
      lastSeq = data.seq;
      blocksDropped += dropped;
      blocks++;
      samples += (dropped + 1) * blockSamples;
      const now = clock.now();
      if (anchor === null || Math.abs(anchor + samples * msPerSample - now) > maxDriftMs) {
        if (anchor !== null) reanchors++;
        anchor = now - samples * msPerSample;
      }
      const at = anchor + samples * msPerSample;
      return { pcm: data.pcm, rms: data.rms, peak: data.peak, seq: data.seq, dropped, at };
    },
    /** Call after every graph (re)build: sequence numbers restart and time re-anchors. */
    reset() {
      lastSeq = -1;
      anchor = null;
      samples = 0;
    },
    stats: () => ({ blocks, blocksDropped, reanchors }),
  };
}

/** Samples per worklet block for a config. */
export function blockSamplesOf(config) {
  return Math.round((config.capture.modelRate * config.capture.blockMs) / 1000);
}

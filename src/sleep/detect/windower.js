/**
 * Block intake for detection: keeps the model ring and the recent block levels, and every
 * detect.hopSec of audio (counted in samples, not timers) cuts a detect.windowSec window,
 * gates it on SNR, and copies its PCM into a pooled buffer only when it will be classified.
 */
import { createRingBuffer } from "../capture/ringBuffer";
import { createSnrGate } from "./snrGate";

/** @typedef {{ start: number, end: number, floorDb: number, snrDb: number, levelDb: number,
 *   classify: boolean, sampled: boolean, pcm: Float32Array|null }} Cut */

/**
 * @param {{ config: any, pool: { acquire(): Float32Array } }} deps
 * @returns {{ push(pcm: Float32Array, at: number, levelDb: number, floorDb: number): Cut|null,
 *   reset(): void, windowSamples: number }}
 */
export function createWindower({ config, pool }) {
  const rate = config.capture.modelRate;
  const windowSamples = Math.round(config.detect.windowSec * rate);
  const hopSamples = Math.round(config.detect.hopSec * rate);
  const blocksPerWindow = Math.round((config.detect.windowSec * 1000) / config.capture.blockMs);
  const ring = createRingBuffer({ capacity: windowSamples + rate });
  const levels = new Float64Array(blocksPerWindow);
  const ordered = new Float64Array(blocksPerWindow);
  const gate = createSnrGate(config);
  let levelPos = 0;
  let levelCount = 0;
  let nextCut = windowSamples; // absolute sample count at which the next window ends

  function cut(at, floorDb) {
    const n = Math.min(levelCount, blocksPerWindow);
    for (let i = 0; i < n; i++)
      ordered[i] = levels[(levelPos - n + i + blocksPerWindow) % blocksPerWindow];
    const g = gate.push({
      levels: n === blocksPerWindow ? ordered : ordered.subarray(0, n),
      floorDb,
    });
    let pcm = null;
    if (g.classify) {
      pcm = pool.acquire();
      ring.read(pcm, windowSamples);
    }
    const start = at - config.detect.windowSec * 1000;
    return {
      start,
      end: at,
      floorDb,
      snrDb: g.snrDb,
      levelDb: g.levelDb,
      classify: g.classify,
      sampled: g.sampled,
      pcm,
    };
  }

  return {
    windowSamples,
    /** @param {number} at wall time of the block's last sample */
    push(pcm, at, levelDb, floorDb) {
      ring.write(pcm);
      levels[levelPos] = levelDb;
      levelPos = (levelPos + 1) % blocksPerWindow;
      levelCount++;
      if (ring.written() < nextCut) return null;
      nextCut += hopSamples;
      return cut(at, floorDb);
    },
    /** Start a new audio segment (after a gap): the next window waits for fresh audio. */
    reset() {
      ring.reset();
      gate.reset();
      levelPos = levelCount = 0;
      nextCut = windowSamples;
    },
  };
}

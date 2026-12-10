/**
 * Per-block level in dBFS (reusing the instrument's levelDbfs), clamped to a floor so silence is
 * a number, with "capture/level" bus updates throttled to ui.levelHz.
 */
import { levelDbfs } from "../../utility/readouts";
import { EVENTS } from "../core/events";

/**
 * @param {{ bus?: { emit: Function }, config: any }} deps
 * @returns {{ push(pcm: Float32Array, at: number): number, reset(): void }}
 */
export function createLevelMeter({ bus, config }) {
  const floor = config.detect.floor.minDb;
  const periodMs = 1000 / config.ui.levelHz;
  let lastEmit = -Infinity;

  return {
    /**
     * @param {Float32Array} pcm one block
     * @param {number} at wall time of the block (ms)
     * @returns {number} level in dBFS, never below detect.floor.minDb
     */
    push(pcm, at) {
      const raw = levelDbfs(pcm);
      const dbfs = raw > floor ? raw : floor;
      if (bus && at - lastEmit >= periodMs) {
        lastEmit = at;
        bus.emit(EVENTS.CAPTURE_LEVEL, { dbfs, at });
      }
      return dbfs;
    },
    reset() {
      lastEmit = -Infinity;
    },
  };
}

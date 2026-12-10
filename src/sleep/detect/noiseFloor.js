/**
 * Rolling noise floor: the detect.floor.percentile of block levels over the last
 * detect.floor.windowMin minutes of audio. A ring of per-minute histograms plus their running
 * sum keeps memory fixed; the oldest minute is subtracted when it slides out.
 * Minutes are counted in audio blocks, not wall time, so stalls cannot skew it.
 */
import { createHistogram } from "./histogram";

/**
 * @param {any} config
 * @returns {{ push(levelDb: number): { floorDb: number, levelDb: number, warm: boolean },
 *   floor(): number, reset(): void }}
 */
export function createNoiseFloor(config) {
  const { percentile, windowMin, binDb, warmupSec, minDb, maxDb } = config.detect.floor;
  const blockMs = config.capture.blockMs;
  const blocksPerMinute = Math.round(60000 / blockMs);
  const warmBlocks = Math.ceil((warmupSec * 1000) / blockMs);
  const range = { minDb, maxDb, binDb };
  const minutes = Array.from({ length: windowMin }, () => createHistogram(range));
  const total = createHistogram(range);
  let slot = 0;
  let inSlot = 0;
  let blocks = 0;
  let floorDb = NaN;

  function push(levelDb) {
    if (inSlot === blocksPerMinute) {
      slot = (slot + 1) % windowMin;
      total.subtract(minutes[slot]);
      minutes[slot].clear();
      inSlot = 0;
    }
    minutes[slot].add(levelDb);
    total.add(levelDb);
    inSlot++;
    blocks++;
    floorDb = total.quantile(percentile);
    return { floorDb, levelDb, warm: blocks >= warmBlocks };
  }

  return {
    push,
    floor: () => floorDb,
    reset() {
      minutes.forEach((h) => h.clear());
      total.clear();
      slot = inSlot = blocks = 0;
      floorDb = NaN;
    },
  };
}

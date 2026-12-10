/** @jest-environment node */
import { createMinuteAggregator } from "./minuteAggregator";
import { makeConfig } from "../core/config";

const config = makeConfig();

describe("minuteAggregator", () => {
  it("computes level statistics, coverage and class seconds per minute", () => {
    const out = [];
    const agg = createMinuteAggregator({ config, sessionId: "s", onMinute: (m) => out.push(m) });
    for (let i = 1; i <= 600; i++)
      agg.pushBlock({ at: i * 100, dbfs: i <= 540 ? -60 : -40, floorDb: -61 });
    agg.pushWindow({
      at: 5000,
      classified: true,
      unknown: true,
      skipped: false,
      activeCls: "snore",
      snrDb: 25,
    });
    agg.pushWindow({
      at: 6000,
      classified: false,
      unknown: false,
      skipped: true,
      activeCls: null,
      snrDb: 0,
    });
    agg.pushEventOpen("snore", 4000);
    agg.closeUpTo(59_999);
    expect(out).toEqual([]);
    agg.closeUpTo(60_000);
    expect(out).toHaveLength(1);
    const [m] = out;
    expect(m).toMatchObject({
      sessionId: "s",
      t: 0,
      coveredSec: 60,
      floorDb: -61,
      maxDb: -40,
      windows: 2,
      windowsClassified: 1,
      windowsUnknown: 1,
      windowsSkipped: 1,
    });
    expect(m.l10Db).toBeCloseTo(-59.75, 0); // rank 540 of 600 is the last -60 dB block
    expect(m.leqDb).toBeCloseTo(10 * Math.log10(0.9 * 1e-6 + 0.1 * 1e-4), 1);
    expect(m.secondsByClass.snore).toBe(1);
    expect(m.snoreBandSec.loud).toBe(1);
    expect(m.eventsByClass.snore).toBe(1);
  });

  it("emits nothing for minutes without data and flushes the rest in order", () => {
    const out = [];
    const agg = createMinuteAggregator({ config, sessionId: "s", onMinute: (m) => out.push(m) });
    agg.pushBlock({ at: 180_100, dbfs: -50, floorDb: -55 });
    agg.pushBlock({ at: 60_100, dbfs: -50, floorDb: -55 });
    agg.flush();
    expect(out.map((m) => m.t)).toEqual([60_000, 180_000]);
    expect(out[0].coveredSec).toBe(0.1);
  });
});

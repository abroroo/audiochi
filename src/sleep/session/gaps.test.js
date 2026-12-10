/** @jest-environment node */
import fc from "fast-check";
import { createGaps, mergeGaps, coveredMs } from "./gaps";
import { createBus } from "../core/bus";
import { createFakeClock } from "../core/clock";
import { createIds } from "../core/ids";
import { EVENTS } from "../core/events";

function setup() {
  const bus = createBus();
  const written = [];
  const seen = [];
  bus.on(EVENTS.GAP_OPENED, (g) => seen.push(["open", g.cause]));
  bus.on(EVENTS.GAP_CLOSED, (g) => seen.push(["close", g.cause]));
  const gaps = createGaps({
    ids: createIds({ clock: createFakeClock() }),
    bus,
    write: (g) => written.push(g),
  });
  gaps.setSession("ses_1");
  return { gaps, written, seen };
}

describe("gaps", () => {
  it("opens, merges overlapping causes (first wins) and closes", () => {
    const { gaps, written, seen } = setup();
    const g = gaps.open("model", 1000);
    expect(g).toMatchObject({ sessionId: "ses_1", start: 1000, end: null, cause: "model" });
    gaps.open("muted", 1500, "TRACK_MUTED");
    expect(gaps.current().detail).toBe("muted:TRACK_MUTED");
    expect(gaps.close(3000, { cause: "paused" })).toBeNull();
    expect(gaps.close(3000)).toMatchObject({ start: 1000, end: 3000, cause: "model" });
    expect(gaps.current()).toBeNull();
    expect(gaps.close(4000)).toBeNull();
    expect(written).toHaveLength(3); // open, merge update, close: written immediately
    expect(seen).toEqual([
      ["open", "model"],
      ["close", "model"],
    ]);
  });

  it("never closes before it opened and records finished gaps", () => {
    const { gaps } = setup();
    gaps.open("hidden", 5000);
    expect(gaps.close(4000).end).toBe(5000);
    expect(gaps.record("suspended", 10, 20, "clockJump")).toMatchObject({ start: 10, end: 20 });
  });
});

describe("mergeGaps / coveredMs", () => {
  it("merges, clips and runs open gaps to the session end", () => {
    const gaps = [
      { start: 50, end: 70 },
      { start: -10, end: 5 },
      { start: 60, end: 80 },
      { start: 90, end: null },
    ];
    expect(mergeGaps(gaps, 0, 100)).toEqual([
      { start: 0, end: 5 },
      { start: 50, end: 80 },
      { start: 90, end: 100 },
    ]);
    expect(coveredMs(0, 100, gaps)).toBe(55);
  });

  const gapArb = fc
    .record({
      start: fc.integer({ min: -100, max: 1100 }),
      len: fc.integer({ min: 0, max: 300 }),
      open: fc.boolean(),
    })
    .map(({ start, len, open }) => ({ start, end: open ? null : start + len }));

  it("merged gaps are sorted and disjoint; covered + gap time = session time", () => {
    fc.assert(
      fc.property(fc.array(gapArb, { maxLength: 30 }), (gaps) => {
        const merged = mergeGaps(gaps, 0, 1000);
        for (let i = 0; i < merged.length; i++) {
          if (merged[i].end <= merged[i].start) return false;
          if (i && merged[i].start <= merged[i - 1].end) return false;
        }
        const gapTime = merged.reduce((s, g) => s + g.end - g.start, 0);
        return coveredMs(0, 1000, gaps) + gapTime === 1000;
      }),
    );
  });
});

import { buildReport } from "./report";

const T0 = 1_700_000_000_000;
const I = 30_000;
const good = { frames: 60, rmsDbfs: -60, ctxState: "running", trackMuted: false,
  trackReadyState: "live", visibility: "visible", wakeHeld: true };

/** @param {number} i sample index @param {object} [over] */
const sample = (i, over = {}) => ({
  kind: "sample", t: T0 + i * I, ...good, batteryLevel: 0.5 + i * 0.01, charging: true, ...over,
});

describe("buildReport", () => {
  it("reports full coverage for a healthy night", () => {
    const entries = Array.from({ length: 11 }, (_, i) => sample(i));
    const r = buildReport({ id: "s", start: T0, end: T0 + 10 * I, endReason: "user" }, entries);
    expect(r.coveragePct).toBe(100);
    expect(r.gaps).toEqual([]);
    expect(r.segments).toEqual([{ start: T0, end: T0 + 10 * I, ok: true }]);
    expect(r.battery).toHaveLength(11);
    expect(r.batteryDelta).toBeCloseTo(0.1, 5);
    expect(r.wakeHeldPct).toBe(100);
  });

  it("turns bad samples into merged gaps with causes", () => {
    const entries = [
      sample(0), sample(1),
      sample(2, { trackMuted: true }),
      sample(3, { ctxState: "interrupted" }),
      sample(4), sample(5, { frames: 0, rmsDbfs: null }), sample(6),
    ];
    const r = buildReport({ id: "s", start: T0, end: T0 + 6 * I }, entries);
    expect(r.gaps).toEqual([
      { start: T0 + I, end: T0 + 3 * I, cause: "muted", causes: ["muted", "interrupted"] },
      { start: T0 + 4 * I, end: T0 + 5 * I, cause: "noFrames", causes: ["noFrames"] },
    ]);
    expect(r.coveragePct).toBe(50);
  });

  it("marks missing samples (frozen page) and stored killed gaps", () => {
    const entries = [
      sample(0), sample(1), sample(10), // 9 intervals missing
      { kind: "gap", t: T0, start: T0 + 10 * I, end: T0 + 20 * I, cause: "killed" },
      { kind: "event", t: T0 + 5, type: "page/pagehide" },
    ];
    const r = buildReport({ id: "s", start: T0, end: T0 + 20 * I }, entries);
    // The freeze and the kill touch, so they merge; both causes are kept.
    expect(r.gaps.map((g) => [g.causes, (g.end - g.start) / I])).toEqual([
      [["noSamples", "killed"], 19],
    ]);
    expect(r.coveragePct).toBe(5);
    expect(r.events).toHaveLength(1);
  });

  it("counts a silent tail after the last sample on an open session", () => {
    const r = buildReport({ id: "s", start: T0, end: null }, [sample(0), sample(1)], {
      now: T0 + 10 * I,
    });
    expect(r.end).toBe(T0 + 10 * I);
    expect(r.gaps).toEqual([
      { start: T0 + I, end: T0 + 10 * I, cause: "noSamples", causes: ["noSamples"] },
    ]);
  });

  it("ignores frameless start-up and stop ticks shorter than a few seconds", () => {
    const entries = [
      sample(0, { frames: 0, rmsDbfs: null }),
      { ...sample(0), t: T0 + 500, frames: 0, rmsDbfs: null },
      sample(1),
    ];
    const r = buildReport({ id: "s", start: T0, end: T0 + I }, entries);
    expect(r.gaps).toEqual([]);
  });

  it("handles an empty session and missing battery", () => {
    const r = buildReport({ id: "s", start: T0, end: T0 }, [sample(0, { batteryLevel: null })]);
    expect(r.coveragePct).toBe(0);
    expect(r.battery).toEqual([]);
    expect(r.batteryDelta).toBeNull();
  });
});

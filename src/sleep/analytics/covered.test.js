/** @jest-environment node */
import fc from "fast-check";
import { coveredTime, mergeIntervals, sessionEnd, sessionGaps } from "./covered";

describe("covered time", () => {
  it("merges overlapping gaps, first cause first, later causes kept", () => {
    const merged = mergeIntervals([
      { start: 50, end: 70, cause: "hidden" },
      { start: 10, end: 30, cause: "muted" },
      { start: 20, end: 40, cause: "suspended" },
      { start: 5, end: 5, cause: "empty" },
    ]);
    expect(merged).toEqual([
      { start: 10, end: 40, causes: ["muted", "suspended"] },
      { start: 50, end: 70, causes: ["hidden"] },
    ]);
  });

  it("clips gaps to the session and runs open gaps to its end", () => {
    const s = { start: 100, end: 200 };
    const gaps = [
      { start: 50, end: 120, cause: "killed" },
      { start: 180, end: null, cause: "ended" },
    ];
    expect(sessionGaps(s, gaps)).toEqual([
      { start: 100, end: 120, causes: ["killed"] },
      { start: 180, end: 200, causes: ["ended"] },
    ]);
    expect(coveredTime(s, gaps)).toEqual({ wallMs: 100, gapMs: 40, coveredMs: 60 });
  });

  it("uses the last heartbeat when a session has no end", () => {
    expect(sessionEnd({ start: 1, end: null, lastHeartbeatAt: 9 })).toBe(9);
    expect(sessionEnd({ start: 1, end: null })).toBe(1);
  });

  it("property: merged gaps are sorted and disjoint; covered + gap = wall", () => {
    const gap = fc
      .tuple(fc.integer({ min: 0, max: 1000 }), fc.integer({ min: 0, max: 300 }))
      .map(([start, len]) => ({ start, end: start + len, cause: "muted" }));
    fc.assert(
      fc.property(fc.array(gap, { maxLength: 20 }), (gaps) => {
        const s = { start: 100, end: 900 };
        const m = sessionGaps(s, gaps);
        for (let i = 1; i < m.length; i++) expect(m[i].start).toBeGreaterThan(m[i - 1].end);
        const t = coveredTime(s, gaps);
        expect(t.coveredMs + t.gapMs).toBe(t.wallMs);
        expect(t.coveredMs).toBeGreaterThanOrEqual(0);
      }),
    );
  });
});

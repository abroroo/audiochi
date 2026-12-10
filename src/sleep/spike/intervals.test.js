import { clipGaps, mergeGaps, toSegments } from "./intervals";

describe("mergeGaps", () => {
  it("merges overlapping and touching gaps, first cause wins", () => {
    const merged = mergeGaps([
      { start: 50, end: 60, cause: "muted" },
      { start: 10, end: 20, cause: "hidden" },
      { start: 20, end: 30, cause: "suspended" },
      { start: 25, end: 28, cause: "hidden" },
      { start: 40, end: 40, cause: "empty" },
    ]);
    expect(merged).toEqual([
      { start: 10, end: 30, cause: "hidden", causes: ["hidden", "suspended"] },
      { start: 50, end: 60, cause: "muted", causes: ["muted"] },
    ]);
  });
});

describe("clipGaps", () => {
  it("cuts to the session and drops gaps outside it", () => {
    const out = clipGaps(
      [
        { start: 0, end: 15, cause: "a" },
        { start: 95, end: 200, cause: "b" },
        { start: 300, end: 400, cause: "c" },
      ],
      10,
      100,
    );
    expect(out.map((g) => [g.start, g.end])).toEqual([[10, 15], [95, 100]]);
  });
});

describe("toSegments", () => {
  it("fills covered spans between gaps", () => {
    const segs = toSegments([{ start: 20, end: 30, cause: "muted" }], 0, 50);
    expect(segs).toEqual([
      { start: 0, end: 20, ok: true },
      { start: 20, end: 30, ok: false, cause: "muted" },
      { start: 30, end: 50, ok: true },
    ]);
  });
  it("handles a gap at the very start and end", () => {
    expect(toSegments([{ start: 0, end: 50, cause: "x" }], 0, 50)).toHaveLength(1);
  });
});

import { formatClock, formatDuration, formatElapsed } from "./format";

describe("format", () => {
  it("formats elapsed time", () => {
    expect(formatElapsed(0)).toBe("0:00:00");
    expect(formatElapsed(3_723_900)).toBe("1:02:03");
    expect(formatElapsed(-5)).toBe("0:00:00");
  });
  it("formats durations at three scales", () => {
    expect(formatDuration(45_000)).toBe("45s");
    expect(formatDuration(12 * 60_000)).toBe("12m");
    expect(formatDuration((7 * 60 + 5) * 60_000)).toBe("7h 05m");
  });
  it("formats local clock time", () => {
    expect(formatClock(new Date(2026, 0, 1, 3, 7).getTime())).toBe("03:07");
  });
});

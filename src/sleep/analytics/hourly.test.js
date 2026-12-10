/** @jest-environment node */
import { hourRows, hourly, snorePeakHour } from "./hourly";

const H = 3600000;

describe("hour rows", () => {
  it("follows the local clock, including half-hour zones", () => {
    const start = Date.UTC(2026, 11, 10, 22, 10); // 23:10 Berlin
    const rows = hourRows({ start, end: start + 2 * H, tz: "Europe/Berlin" });
    expect(rows.map((r) => r.hour)).toEqual([23, 0, 1]);
    expect(rows[0].start).toBe(Date.UTC(2026, 11, 10, 22, 0));
    const india = hourRows({
      start: Date.UTC(2026, 0, 1, 18, 0),
      end: Date.UTC(2026, 0, 1, 19, 0),
      tz: "Asia/Kolkata",
    });
    expect(india[0].start).toBe(Date.UTC(2026, 0, 1, 17, 30)); // 23:00 IST
  });

  it("marks the repeated hour when clocks go back (DST, 09 'Time')", () => {
    // 25 Oct 2026, Berlin: 03:00 CEST → 02:00 CET (01:00 UTC)
    const start = Date.UTC(2026, 9, 24, 23, 0); // 01:00 CEST
    const rows = hourRows({ start, end: start + 4 * H, tz: "Europe/Berlin" });
    expect(rows.map((r) => [r.hour, r.repeat])).toEqual([
      [1, false],
      [2, false],
      [2, true],
      [3, false],
    ]);
  });

  it("splits events, gaps and snore seconds across hours", () => {
    const start = Date.UTC(2026, 0, 1, 0, 0);
    const span = { start, end: start + 2 * H, tz: "UTC" };
    const snore = [
      { start: start + H - 30000, end: start + H + 30000, band: "loud", cls: "snore" },
    ];
    const rows = hourly({
      span,
      events: snore,
      gaps: [{ start: start + 10 * 60000, end: start + 20 * 60000, causes: ["muted"] }],
      episodes: [],
      snore,
    });
    expect(rows).toHaveLength(2);
    expect(rows[0].snoreBandSec.loud).toBe(30);
    expect(rows[1].snoreBandSec.loud).toBe(30);
    expect(rows[0].events).toHaveLength(1);
    expect(rows[1].events).toHaveLength(1);
    expect(rows[0].gaps).toHaveLength(1);
    expect(snorePeakHour(snore, "UTC")).toBe(start);
    expect(snorePeakHour([], "UTC")).toBeNull();
  });
});

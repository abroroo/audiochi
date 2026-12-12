/** @jest-environment node */
import { createReports } from "../services/reports";
import { nightRecords, seededRepos, H, MIN, T0 } from "../__fixtures__/night";
import { landscapeGrid, landscapeReadout, LOUDNESS_NOTE, rowAt } from "./landscape";

async function grid(o, opts) {
  const { repos, config } = await seededRepos([nightRecords(o)]);
  const night = await createReports({ repos, config }).night("2026-12-10");
  return landscapeGrid(night, opts);
}
const rowOf = (g, t) => g.rows.findIndex((r) => r.t === t);
const mean = (g, r) => {
  let s = 0;
  for (let c = 0; c < g.cols; c++) s += g.heights[r * g.cols + c];
  return s / g.cols;
};

describe("night landscape grid (D38)", () => {
  it("one row per minute, 32 bands, heights 0..1, hour ticks in the night's zone", async () => {
    const g = await grid();
    expect(g.rows).toHaveLength(480);
    expect(g.cols).toBe(32);
    expect(g.heights).toHaveLength(480 * 32);
    expect(g.mode).toBe("spectral");
    expect(g.note).toBeNull();
    expect(Math.min(...g.heights)).toBeGreaterThanOrEqual(0);
    expect(Math.max(...g.heights)).toBeLessThanOrEqual(1);
    expect(g.ticks[0]).toEqual({ row: 60, label: "00:00" });
    expect(g.ticks.map((t) => t.label)).toEqual(["00:00", "01:00", "02:00", "03:00", "04:00", "05:00", "06:00"]);
  });

  it("snoring raises the bass; snore rows are tinted and carry their clip", async () => {
    const g = await grid();
    const snoreRow = rowOf(g, T0 + 2 * H + 20 * MIN);
    const quietRow = rowOf(g, T0 + 30 * MIN);
    expect(g.heights[snoreRow * 32]).toBeGreaterThan(g.heights[quietRow * 32] + 0.3);
    expect(g.rows[snoreRow]).toMatchObject({ cls: "snore", color: "#fb923c", clipId: "clp_ses_a_s0" });
    expect(landscapeReadout(g, snoreRow)).toBe("1:20 am · Snore · light");
    expect(landscapeReadout(g, quietRow)).toBe("11:30 pm · quiet");
  });

  it("gaps are flat and say not listening", async () => {
    const g = await grid();
    const r = rowOf(g, T0 + 3 * H + MIN);
    expect(g.rows[r].gap).toBe(true);
    expect(mean(g, r)).toBe(0);
    expect(landscapeReadout(g, r)).toBe("2:01 am · not listening");
  });

  it("old nights: loudness only, every band the same, labelled; never invented spectra", async () => {
    const g = await grid({ spectrum: false });
    expect(g.mode).toBe("loudness");
    expect(g.note).toBe(LOUDNESS_NOTE);
    const r = rowOf(g, T0 + 10 * MIN);
    const row = Array.from(g.heights.slice(r * 32, r * 32 + 32));
    expect(new Set(row).size).toBe(1);
  });

  it("long nights merge minutes to stay within the row limit; the scrubber maps to rows", async () => {
    const g = await grid({ hours: 8 }, { maxRows: 100 });
    expect(g.rows.length).toBeLessThanOrEqual(100);
    expect(g.minutesPerRow).toBe(5);
    expect(rowAt(g, 0)).toBe(0);
    expect(rowAt(g, 1)).toBe(g.rows.length - 1);
    expect(rowAt(g, 2)).toBe(g.rows.length - 1);
  });
});

describe("loudness-only height", () => {
  it("stays under half height, so an old night never looks like a spectrum", async () => {
    const { repos, config } = await seededRepos([nightRecords({ spectrum: false })]);
    const night = await createReports({ repos, config }).night("2026-12-10");
    night.minutes.forEach((m, i) => (m.leqDb = -60 + (i % 20)));
    const g = landscapeGrid(night);
    expect(Math.max(...g.heights)).toBeLessThanOrEqual(0.45);
    expect(Math.max(...g.heights)).toBeGreaterThan(0.3);
  });
});

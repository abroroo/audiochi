/** @jest-environment node */
import { heatmapHours, heatmapRow } from "./heatmap";

const MIN = 60000;
const T0 = Date.UTC(2026, 11, 10, 22, 0); // 23:00 Berlin

describe("heatmap", () => {
  it("lists the night's hours across midnight", () => {
    expect(heatmapHours(21, 9)).toEqual([21, 22, 23, 0, 1, 2, 3, 4, 5, 6, 7, 8]);
    expect(heatmapHours(0, 0)).toHaveLength(24);
  });

  it("divides snoring by listened minutes per local hour, null when barely listened", () => {
    const minutes = [];
    for (let i = 0; i < 120; i++) minutes.push({ t: T0 + i * MIN, coveredSec: 60 });
    minutes.push({ t: T0 + 120 * MIN, coveredSec: 60 }); // 01:00, one minute only
    const snore = [
      { start: T0 + 70 * MIN, end: T0 + 85 * MIN }, // 15 min at 00:xx
      { start: T0 + 121 * MIN, end: T0 + 122 * MIN }, // at 01:xx, too little listening
    ];
    const row = heatmapRow(
      { nightOf: "2026-12-10", tz: "Europe/Berlin", minutes, snore },
      { startHour: 21, endHour: 9 },
    );
    const at = (h) => row.cells.find((c) => c.hour === h);
    expect(at(23)).toMatchObject({ coveredMin: 60, snoreMin: 0, value: 0 });
    expect(at(0)).toMatchObject({ coveredMin: 60, snoreMin: 15, value: 15 });
    expect(at(1)).toMatchObject({ coveredMin: 1, value: null });
    expect(at(22).value).toBeNull();
  });
});

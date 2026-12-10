/** @jest-environment node */
import { makeSessionRecord, nightOf, tzOffsetMin } from "./sessionRecord";
import { createIds } from "../core/ids";
import { createFakeClock } from "../core/clock";
import { makeConfig } from "../core/config";

describe("which night", () => {
  it("assigns early-morning starts to the previous evening", () => {
    const berlin = "Europe/Berlin";
    expect(nightOf(Date.UTC(2026, 11, 10, 23, 40), berlin, 12)).toBe("2026-12-10"); // 00:40 on 11th
    expect(nightOf(Date.UTC(2026, 11, 10, 21, 0), berlin, 12)).toBe("2026-12-10");
    expect(nightOf(Date.UTC(2026, 11, 11, 12, 0), berlin, 12)).toBe("2026-12-11");
    expect(nightOf(Date.UTC(2026, 2, 1, 0, 30), "UTC", 12)).toBe("2026-02-28");
  });

  it("computes the zone offset, including DST", () => {
    expect(tzOffsetMin(Date.UTC(2026, 0, 1), "Europe/Berlin")).toBe(60);
    expect(tzOffsetMin(Date.UTC(2026, 6, 1), "Europe/Berlin")).toBe(120);
    expect(tzOffsetMin(Date.UTC(2026, 6, 1), "America/New_York")).toBe(-240);
  });

  it("builds a full session record", () => {
    const clock = createFakeClock({ now: Date.UTC(2026, 11, 10, 22) });
    const config = makeConfig();
    const rec = makeSessionRecord({
      ids: createIds({ clock }),
      now: clock.now(),
      config,
      info: { ua: "x", standalone: true, timeZone: "Europe/Berlin" },
      options: { tags: ["t"] },
    });
    expect(rec).toMatchObject({
      status: "arming",
      nightOf: "2026-12-10",
      tzOffsetMin: 60,
      configHash: config.hash,
      tags: ["t"],
      endReason: null,
      platform: { ua: "x", standalone: true },
    });
    expect(rec.id.startsWith("ses_")).toBe(true);
  });
});

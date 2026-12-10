/** @jest-environment node */
import { clockText, localHourStart, localParts, tzOffsetMin } from "./localTime";

describe("local time", () => {
  it("reads local parts, offsets and clock text in any zone", () => {
    const t = Date.UTC(2026, 11, 11, 2, 12); // 03:12 Berlin
    expect(localParts(t, "Europe/Berlin")).toMatchObject({ y: 2026, m: 12, d: 11, h: 3, min: 12 });
    expect(clockText(t, "Europe/Berlin")).toBe("03:12");
    expect(tzOffsetMin(t, "Asia/Kolkata")).toBe(330);
    expect(tzOffsetMin(t, "America/St_Johns")).toBe(-210);
  });

  it("finds the start of the local hour", () => {
    const t = Date.UTC(2026, 0, 1, 18, 10); // 23:40 IST
    expect(localHourStart(t, "Asia/Kolkata")).toBe(Date.UTC(2026, 0, 1, 17, 30));
    expect(localHourStart(t, "UTC")).toBe(Date.UTC(2026, 0, 1, 18, 0));
  });
});

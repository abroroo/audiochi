/** @jest-environment node */
import { createFakeClock } from "./clock";
import { createIds, idTime } from "./ids";

describe("ids", () => {
  it("are prefixed, unique and sort by time", () => {
    const clock = createFakeClock({ now: 1_700_000_000_000 });
    const ids = createIds({ clock, random: () => 0.5 });
    const a = ids.next("evt");
    const b = ids.next("evt");
    clock.advance(1);
    const c = ids.next("evt");
    expect(a.startsWith("evt_")).toBe(true);
    expect(new Set([a, b, c]).size).toBe(3);
    expect([c, b, a].sort()).toEqual([a, b, c]);
    expect(idTime(c)).toBe(1_700_000_000_001);
    expect(idTime("bad")).toBeNaN();
  });
});

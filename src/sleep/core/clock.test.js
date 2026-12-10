/** @jest-environment node */
import { createClock, createFakeClock } from "./clock";

describe("clock", () => {
  it("real clock reads host time", () => {
    const c = createClock();
    expect(Math.abs(c.now() - Date.now())).toBeLessThan(50);
    expect(typeof c.monotonic()).toBe("number");
  });

  it("fake clock fires timers in time order and advances wall with monotonic", () => {
    const c = createFakeClock({ now: 1000 });
    const order = [];
    c.setTimeout(() => order.push(["b", c.monotonic(), c.now()]), 20);
    c.setTimeout(() => order.push(["a", c.monotonic(), c.now()]), 10);
    const id = c.setTimeout(() => order.push(["x"]), 15);
    c.clearTimeout(id);
    c.advance(30);
    expect(order).toEqual([
      ["a", 10, 1010],
      ["b", 20, 1020],
    ]);
    expect(c.now()).toBe(1030);
    expect(c.pending()).toBe(0);
  });

  it("fake clock runs timers scheduled by timers within the same advance", () => {
    const c = createFakeClock();
    let n = 0;
    const tick = () => {
      n++;
      c.setTimeout(tick, 100);
    };
    c.setTimeout(tick, 100);
    c.advance(1000);
    expect(n).toBe(10);
  });

  it("advanceAsync lets promises settle between timers", async () => {
    const c = createFakeClock();
    const seen = [];
    c.setTimeout(() => Promise.resolve().then(() => seen.push(c.monotonic())), 5);
    c.setTimeout(() => seen.push("t10"), 10);
    await c.advanceAsync(20);
    expect(seen).toEqual([5, "t10"]);
  });

  it("jumpWall moves only wall time", () => {
    const c = createFakeClock({ now: 0 });
    c.jumpWall(60000);
    expect(c.now()).toBe(60000);
    expect(c.monotonic()).toBe(0);
  });
});

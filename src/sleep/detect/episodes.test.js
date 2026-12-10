/** @jest-environment node */
import { createEpisodes } from "./episodes";
import { makeConfig } from "../core/config";

describe("episodes", () => {
  it("opens after minEvents onsets within the window and measures the period", () => {
    const ep = createEpisodes(makeConfig());
    expect(ep.addOnsets([0], "a")).toBe(false);
    expect(ep.addOnsets([4000], "b")).toBe(false);
    expect(ep.addOnsets([8000], "c")).toBe(true);
    expect(ep.current()).toMatchObject({
      start: 0,
      end: 8000,
      events: 3,
      onsets: 3,
      regular: true,
      medianPeriodSec: 4,
    });
    expect(ep.endEvent({ start: 8000, end: 9000, band: "loud" }, "c")).toBe(true);
    ep.addOnsets([12000], "d");
    expect(ep.current()).toMatchObject({ events: 4, end: 12000, loudSec: 1 });
    expect(ep.tick(12000 + 120_000)).toBeNull();
    expect(ep.tick(12001 + 120_000)).toMatchObject({ events: 4, onsets: 4 });
    expect(ep.current()).toBeNull();
  });

  it("opens inside one long snore event and stays open while snoring continues", () => {
    const ep = createEpisodes(makeConfig());
    expect(ep.addOnsets([0, 3000, 6000], "e1")).toBe(true);
    for (let t = 9000; t < 600_000; t += 3000) {
      ep.addOnsets([t], "e1");
      ep.touch(t + 1000);
      expect(ep.tick(t + 1000)).toBeNull();
    }
    expect(ep.current()).toMatchObject({ events: 1, regular: true, medianPeriodSec: 3 });
    expect(ep.flush()).toMatchObject({ start: 0 });
    expect(ep.flush()).toBeNull();
  });

  it("forgets stale candidates and flags irregular spacing", () => {
    const ep = createEpisodes(makeConfig());
    ep.addOnsets([0], "a");
    ep.tick(70_000);
    expect(ep.addOnsets([70_000, 71_000], "b")).toBe(false);
    expect(ep.addOnsets([71_500], "c")).toBe(true);
    expect(ep.current().regular).toBe(false); // 0.5-1 s spacing is too fast for breathing
    expect(ep.endEvent({ start: 0, end: 10, band: "quiet" }, "old")).toBe(false);
  });
});

/** @jest-environment node */
import { createWatchdog, WATCHDOG_SIGNALS as W } from "./watchdog";
import { createFakeClock } from "../core/clock";
import { makeConfig } from "../core/config";

function setup() {
  const clock = createFakeClock({ now: 1e6 });
  const signals = [];
  const wd = createWatchdog({
    clock,
    config: makeConfig(),
    onSignal: (t, p) => signals.push([t, p]),
  });
  return { clock, wd, signals };
}

describe("watchdog", () => {
  it("fires NO_FRAMES once after noFramesSec without frames, with the last frame time", () => {
    const { clock, wd, signals } = setup();
    wd.start();
    wd.frame(-50, 1e6 + 1);
    clock.advance(5000);
    expect(signals).toEqual([]);
    clock.advance(1000);
    expect(signals).toEqual([[W.NO_FRAMES, { lastFrameAt: 1e6 + 1 }]]);
    clock.advance(10000);
    expect(signals).toHaveLength(1);
    wd.frame(-50, 2e6); // frames again re-arm it
    clock.advance(7000);
    expect(signals).toHaveLength(2);
  });

  it("fires FLAT after flatSec of digital silence", () => {
    const { clock, wd, signals } = setup();
    wd.start();
    for (let i = 0; i < 250; i++) {
      wd.frame(-140, clock.now());
      clock.advance(100);
    }
    expect(signals.map((s) => s[0])).toEqual([W.FLAT]);
  });

  it("detects a wall-clock jump as a gap span", () => {
    const { clock, wd, signals } = setup();
    wd.start();
    wd.frame(-50, 0);
    clock.advance(1000);
    clock.jumpWall(120_000);
    wd.frame(-50, 0);
    clock.advance(1000);
    expect(signals[0][0]).toBe(W.CLOCK_JUMP);
    expect(signals[0][1]).toMatchObject({ start: 1e6 + 1000, end: 1e6 + 122_000 });
  });

  it("stops cleanly and survives stop/start from inside a signal", () => {
    const clock = createFakeClock();
    let wd;
    let n = 0;
    wd = createWatchdog({
      clock,
      config: makeConfig(),
      onSignal: () => {
        n++;
        wd.stop();
        wd.start();
      },
    });
    wd.start();
    clock.advance(60_000);
    expect(clock.pending()).toBe(1);
    expect(n).toBeGreaterThan(0);
    wd.stop();
    expect(wd.running()).toBe(false);
    expect(clock.pending()).toBe(0);
  });
});

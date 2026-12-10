import { createSampler } from "./sampler";
import { createFakeClock } from "./__fixtures__/fakeClock";
import { flush } from "./__fixtures__/fakes";

/** Advances in interval steps, letting each async tick settle. */
async function step(clock, ms, times) {
  for (let i = 0; i < times; i++) {
    clock.advance(ms);
    await flush();
  }
}

describe("createSampler", () => {
  function setup() {
    const clock = createFakeClock(0);
    const ticks = [];
    const stalls = [];
    const sampler = createSampler({
      clock, intervalMs: 30, stallFactor: 2,
      tick: (now) => ticks.push(now),
      onStall: (from, to) => stalls.push([from, to]),
    });
    return { clock, ticks, stalls, sampler };
  }

  it("ticks at start and every interval", async () => {
    const { clock, ticks, sampler } = setup();
    await sampler.start();
    await step(clock, 30, 3);
    expect(ticks).toEqual([0, 30, 60, 90]);
    sampler.stop();
    clock.advance(100);
    expect(ticks).toHaveLength(4);
  });

  it("reports a stall when the page was frozen", async () => {
    const { clock, stalls, sampler } = setup();
    await sampler.start();
    clock.set(500); // timers did not fire while frozen
    await sampler.tickNow();
    expect(stalls).toEqual([[0, 500]]);
  });

  it("routes tick errors to onError and keeps going", async () => {
    const clock = createFakeClock(0);
    const onError = jest.fn();
    const sampler = createSampler({
      clock, intervalMs: 10, stallFactor: 2, onStall: () => {}, onError,
      tick: () => {
        throw new Error("boom");
      },
    });
    await sampler.start();
    await sampler.tickNow();
    expect(onError).toHaveBeenCalledTimes(2);
  });
});

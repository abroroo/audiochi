/** @jest-environment node */
import { createHeartbeat } from "./heartbeat";
import { createFakeClock } from "../core/clock";
import { makeConfig } from "../core/config";

describe("heartbeat", () => {
  it("writes every heartbeatSec until stopped and reports write errors", async () => {
    const clock = createFakeClock({ now: 0 });
    const writes = [];
    const onError = jest.fn();
    let fail = false;
    const hb = createHeartbeat({
      clock,
      config: makeConfig(),
      onError,
      write: async (at) => {
        if (fail) throw new Error("disk");
        writes.push(at);
      },
    });
    hb.start();
    await clock.advanceAsync(95_000);
    expect(writes).toEqual([30_000, 60_000, 90_000]);
    fail = true;
    await clock.advanceAsync(30_000);
    expect(onError).toHaveBeenCalledTimes(1);
    hb.stop();
    expect(hb.running()).toBe(false);
    await clock.advanceAsync(60_000);
    expect(writes).toHaveLength(3);
  });
});

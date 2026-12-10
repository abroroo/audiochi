/** @jest-environment node */
import { createBus } from "./bus";
import { EVENTS } from "./events";
import { createFakeClock } from "./clock";
import { createLog } from "./log";

describe("log", () => {
  it("keeps the last N entries and forwards errors to the bus", () => {
    const bus = createBus();
    const errors = [];
    bus.on(EVENTS.LOG_ERROR, (e) => errors.push(e));
    const log = createLog({ clock: createFakeClock(), capacity: 3, bus });
    for (let i = 0; i < 5; i++) log.info("w", `m${i}`);
    log.error("where", "bad", { x: 1 });
    expect(log.entries().map((e) => e.message)).toEqual(["m3", "m4", "bad"]);
    expect(log.size()).toBe(3);
    expect(errors).toEqual([{ where: "where", message: "bad" }]);
  });

  it("rejects a zero capacity", () => {
    expect(() => createLog({ clock: createFakeClock(), capacity: 0 })).toThrow(RangeError);
  });
});

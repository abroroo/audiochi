/** @jest-environment node */
import { createBus } from "./bus";
import { EVENTS, allEventTypes } from "./events";

describe("bus", () => {
  it("delivers synchronously in order and unsubscribes", () => {
    const bus = createBus();
    const seen = [];
    const off = bus.on("a", (p) => seen.push(["1", p]));
    bus.on("a", (p) => seen.push(["2", p]));
    bus.emit("a", 5);
    off();
    bus.emit("a", 6);
    expect(seen).toEqual([
      ["1", 5],
      ["2", 5],
      ["2", 6],
    ]);
  });

  it("reports a throwing handler as log/error and keeps going", () => {
    const bus = createBus();
    const errors = [];
    bus.on(EVENTS.LOG_ERROR, (e) => errors.push(e));
    const after = jest.fn();
    bus.on("x", () => {
      throw new Error("boom");
    });
    bus.on("x", after);
    bus.emit("x", 1);
    expect(after).toHaveBeenCalledWith(1);
    expect(errors).toEqual([{ where: "bus:x", message: "boom" }]);
  });

  it("does not recurse when a log/error handler throws", () => {
    const onUnhandledError = jest.fn();
    const bus = createBus({ onUnhandledError });
    bus.on(EVENTS.LOG_ERROR, () => {
      throw new Error("again");
    });
    bus.emit(EVENTS.LOG_ERROR, { where: "t", message: "m" });
    expect(onUnhandledError).toHaveBeenCalledTimes(1);
  });

  it("onAny sees every event", () => {
    const bus = createBus();
    const seen = [];
    bus.onAny((t, p) => seen.push(t + p));
    bus.emit("a", 1);
    bus.emit("b", 2);
    expect(seen).toEqual(["a1", "b2"]);
  });

  it("event types are unique strings", () => {
    const types = allEventTypes();
    expect(new Set(types).size).toBe(types.length);
  });
});

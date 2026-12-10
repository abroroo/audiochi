/** @jest-environment node */
import { SleepError, ERROR_CODES, toSleepError, micErrorCode } from "./errors";

describe("errors", () => {
  it("SleepError carries a code and cause", () => {
    const e = new SleepError(ERROR_CODES.STORAGE, "nope", { cause: 1, detail: 2 });
    expect(e).toBeInstanceOf(Error);
    expect([e.code, e.message, e.cause, e.detail]).toEqual(["storage", "nope", 1, 2]);
  });

  it("toSleepError keeps existing codes and wraps others", () => {
    const e = new SleepError("x");
    expect(toSleepError(e, "y")).toBe(e);
    expect(toSleepError(new Error("m"), "y").code).toBe("y");
    expect(toSleepError("s", "y").message).toBe("s");
  });

  it("maps getUserMedia errors", () => {
    expect(micErrorCode({ name: "NotAllowedError" })).toBe(ERROR_CODES.PERMISSION_DENIED);
    expect(micErrorCode({ name: "NotFoundError" })).toBe(ERROR_CODES.NO_INPUT);
    expect(micErrorCode(new Error("?"))).toBe(ERROR_CODES.CAPTURE_FAILED);
  });
});

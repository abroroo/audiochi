import { collectSample, sampleProblem } from "./collectSample";

const base = { frames: 10, rmsDbfs: -50, ctxState: "running", trackMuted: false,
  trackReadyState: "live" };

describe("sampleProblem", () => {
  it.each([
    [{}, null],
    [{ trackReadyState: "ended" }, "ended"],
    [{ trackMuted: true }, "muted"],
    [{ ctxState: "suspended" }, "suspended"],
    [{ ctxState: "interrupted" }, "interrupted"],
    [{ frames: 0 }, "noFrames"],
    [{ rmsDbfs: -150 }, "flat"],
  ])("%o → %s", (over, expected) => {
    expect(sampleProblem({ ...base, ...over }, -140)).toBe(expected);
  });
});

describe("collectSample", () => {
  const pipeline = {
    takeLevel: () => ({ rmsDbfs: -50, peakDbfs: -40, frames: 60 }),
    snapshot: () => ({ ctxState: "running", trackMuted: false, trackReadyState: "live",
      sampleRate: 48000 }),
  };
  const wake = { held: () => true };
  const doc = { visibilityState: "visible" };

  it("combines level, audio state, page state and battery", async () => {
    const battery = { read: async () => ({ level: 0.42, charging: false }) };
    expect(await collectSample({ pipeline, wake, doc, battery })).toEqual({
      rmsDbfs: -50, peakDbfs: -40, frames: 60, ctxState: "running", trackMuted: false,
      trackReadyState: "live", sampleRate: 48000, visibility: "visible", wakeHeld: true,
      batteryLevel: 0.42, charging: false,
    });
  });

  it("records null battery when unavailable or failing", async () => {
    const battery = { read: async () => { throw new Error("x"); } };
    const s = await collectSample({ pipeline, wake, doc, battery });
    expect(s).toMatchObject({ batteryLevel: null, charging: null });
  });
});

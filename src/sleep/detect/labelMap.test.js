/** @jest-environment node */
import { createLabelMap } from "./labelMap";
import { makeConfig } from "../core/config";

const LABELS = ["dog", "snoring", "coughing", "breathing", "clock alarm", "rain"];
const probs = (o) => LABELS.map((l) => o[l] || 0);

describe("labelMap", () => {
  const lm = createLabelMap(makeConfig(), LABELS);

  it("sums mapped probabilities and puts the rest in other", () => {
    const r = lm.map({
      probs: probs({ snoring: 0.7, dog: 0.2, rain: 0.1 }),
      unknown: false,
      speech: false,
    });
    expect(r.scores.snore).toBeCloseTo(0.7);
    expect(r.scores.other).toBeCloseTo(0.3);
    expect(r).toMatchObject({ top: "snore" });
    expect(lm.missing).toEqual([]);
  });

  it("moves the unmapped mass to talk when the window sounds like speech", () => {
    const r = lm.map({ probs: probs({ dog: 0.6, coughing: 0.4 }), unknown: false, speech: true });
    expect(r.scores.talk).toBeCloseTo(0.6);
    expect(r.scores.other).toBe(0);
    expect(r.top).toBe("talk");
  });

  it("turns an unknown window into other unless a class is confident", () => {
    const low = lm.map({ probs: probs({ snoring: 0.5, rain: 0.5 }), unknown: true, speech: false });
    expect(low.scores).toMatchObject({ other: 1, snore: 0 });
    const high = lm.map({
      probs: probs({ snoring: 0.85, rain: 0.15 }),
      unknown: true,
      speech: false,
    });
    expect(high.top).toBe("snore");
  });

  it("breaks ties by priority and reports labels missing from the model", () => {
    const r = lm.map({
      probs: probs({ coughing: 0.5, snoring: 0.5 }),
      unknown: false,
      speech: false,
    });
    expect(r.top).toBe("cough");
    const other = createLabelMap(
      makeConfig({ labels: { map: { snore: ["snore!"], dog: ["dog"] } } }),
      LABELS,
    );
    expect(other.missing).toEqual(["snore!", "class:dog"]);
  });
});

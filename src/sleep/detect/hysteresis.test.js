/** @jest-environment node */
import { createHysteresis } from "./hysteresis";
import { makeConfig } from "../core/config";

const CLASSES = ["snore", "cough", "talk", "breathing", "alarm", "other"];

describe("hysteresis", () => {
  it("opens at onP and stays open until below offP", () => {
    const h = createHysteresis(makeConfig(), CLASSES);
    const seq = [0.5, 0.6, 0.45, 0.4, 0.39, 0.55];
    expect(seq.map((snore) => h.push({ snore }).cls)).toEqual([
      null,
      "snore",
      "snore",
      "snore",
      null,
      null,
    ]);
  });

  it("picks the highest active class, ties by priority", () => {
    const h = createHysteresis(makeConfig(), CLASSES);
    expect(h.push({ snore: 0.7, cough: 0.9 }).cls).toBe("cough");
    expect(h.push({ snore: 0.7, cough: 0.7 }).cls).toBe("cough");
    expect(h.push({ snore: 0.8, cough: 0.5 })).toEqual({ cls: "snore", p: 0.8 });
    expect(h.isActive("cough")).toBe(true);
    h.reset();
    expect(h.isActive("cough")).toBe(false);
  });
});

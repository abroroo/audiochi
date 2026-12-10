/** @jest-environment node */
import { bandOf, emptyBands } from "./bands";

describe("bands", () => {
  it("maps SNR to bands at the edges", () => {
    const edges = [10, 20, 30];
    expect([5, 10, 19.9, 20, 30, 99].map((s) => bandOf(s, edges))).toEqual([
      "quiet",
      "light",
      "light",
      "loud",
      "veryLoud",
      "veryLoud",
    ]);
    expect(emptyBands()).toEqual({ quiet: 0, light: 0, loud: 0, veryLoud: 0 });
  });
});

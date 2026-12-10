/** @jest-environment node */
import { computeScores } from "./scores";

describe("computeScores", () => {
  it("softmaxes with temperature and flags unknown by energy", () => {
    const r = computeScores(
      { logits: [0, 0], embedding: null },
      { temperature: 1, unknownEnergyThreshold: -5 },
    );
    expect(r.probs[0]).toBeCloseTo(0.5, 6);
    expect(r.energy).toBeCloseTo(-Math.log(2), 6);
    expect(r.unknown).toBe(true); // -0.69 > -5: unlike anything learned
    expect(r.speech).toBe(false);
    const sure = computeScores(
      { logits: [20, 0], embedding: null },
      { unknownEnergyThreshold: -5 },
    );
    expect(sure.unknown).toBe(false);
  });

  it("runs the speech check only with a space and a matching embedding", () => {
    const space = {
      dims: 2,
      embeddingDim: 2,
      mean: new Float32Array(2),
      components: Float32Array.from([1, 0, 0, 1]),
      centroids: Float32Array.from([1, 0]),
      speechPrototype: Float32Array.from([0, 1]),
    };
    const meta = {};
    expect(computeScores({ logits: [1], embedding: [0, 1] }, meta, space).speech).toBe(true);
    expect(computeScores({ logits: [1], embedding: [1, 0] }, meta, space).speech).toBe(false);
    expect(computeScores({ logits: [1], embedding: [0, 1, 0] }, meta, space).speech).toBe(false);
  });
});

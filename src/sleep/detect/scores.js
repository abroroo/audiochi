/**
 * Turns raw model output into probabilities and open-set flags on the main thread, reusing the
 * app's softmax/energy score (src/ml/classifier.js) and speech check (src/ml/space.js).
 * The embedding is projected only for classified windows, where the talk check needs it.
 */
import { energyScore, softmax } from "../../ml/classifier";
import { centroidSims, project, soundsLikeSpeech } from "../../ml/space";

/**
 * @param {{ logits: ArrayLike<number>, embedding: ArrayLike<number>|null }} output
 * @param {{ temperature?: number, unknownEnergyThreshold?: number }} meta model metadata
 * @param {any} [space] decoded embedding space (src/ml/space.js); null disables the talk check
 * @returns {{ probs: number[], energy: number, unknown: boolean, speech: boolean }}
 */
export function computeScores({ logits, embedding }, meta, space = null) {
  const probs = softmax(logits, meta.temperature || 1);
  const energy = energyScore(logits);
  const threshold = meta.unknownEnergyThreshold;
  const unknown = Number.isFinite(threshold) && energy > threshold;
  let speech = false;
  if (space && embedding && embedding.length === space.embeddingDim) {
    const vec = project(space, embedding);
    const sims = centroidSims(space, vec);
    speech = soundsLikeSpeech(space, vec, Math.max(...sims));
  }
  return { probs, energy, unknown, speech };
}

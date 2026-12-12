/**
 * Spectrum of one audio block for the night landscape (D38): a mel profile (bass → treble) in
 * dB, from the last `nFft` samples of the block. Same mel scale as the model's front end
 * (ml/logmel.js), fewer bands. Reuses its buffers: copy the result if you keep it.
 */
import { makeFft, melFilterbank } from "../../ml/logmel";

const LOG_AMIN = 1e-10;

/**
 * @param {{ sampleRate: number, nFft: number, bands: number, fMin: number, fMax: number }} o
 * @returns {{ bands: number, push(pcm: Float32Array): Float32Array }}
 */
export function createSpectrumMeter({ sampleRate, nFft, bands, fMin, fMax }) {
  const filters = melFilterbank({ sampleRate, nFft, nMels: bands, fMin, fMax });
  const fft = makeFft(nFft);
  const hann = Float64Array.from(
    { length: nFft },
    (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / nFft),
  );
  const frame = new Float64Array(nFft);
  const power = new Float64Array(nFft / 2 + 1);
  const out = new Float32Array(bands);
  return {
    bands,
    push(pcm) {
      const from = Math.max(0, pcm.length - nFft);
      for (let i = 0; i < nFft; i++) frame[i] = (pcm[from + i] ?? 0) * hann[i];
      fft(frame, power);
      for (let m = 0; m < bands; m++) {
        const { start, weights } = filters[m];
        let sum = 0;
        for (let i = 0; i < weights.length; i++) sum += weights[i] * power[start + i];
        out[m] = 10 * Math.log10(Math.max(sum, LOG_AMIN));
      }
      return out;
    },
  };
}

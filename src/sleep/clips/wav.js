/**
 * 16-bit mono PCM WAV encoding (05, "Clips"): 44-byte RIFF header plus little-endian samples.
 * parseWav reads the same format back (tests, the clip player's duration).
 */

const HEADER = 44;

/**
 * @param {Int16Array} pcm samples
 * @param {number} sampleRate Hz
 * @returns {Uint8Array} WAV file bytes
 */
export function encodeWav(pcm, sampleRate) {
  const dataBytes = pcm.length * 2;
  const out = new Uint8Array(HEADER + dataBytes);
  const v = new DataView(out.buffer);
  const ascii = (at, s) => [...s].forEach((ch, i) => v.setUint8(at + i, ch.charCodeAt(0)));
  ascii(0, "RIFF");
  v.setUint32(4, 36 + dataBytes, true);
  ascii(8, "WAVE");
  ascii(12, "fmt ");
  v.setUint32(16, 16, true); // fmt chunk size
  v.setUint16(20, 1, true); // PCM
  v.setUint16(22, 1, true); // mono
  v.setUint32(24, sampleRate, true);
  v.setUint32(28, sampleRate * 2, true); // byte rate
  v.setUint16(32, 2, true); // block align
  v.setUint16(34, 16, true); // bits per sample
  ascii(36, "data");
  v.setUint32(40, dataBytes, true);
  for (let i = 0; i < pcm.length; i++) v.setInt16(HEADER + i * 2, pcm[i], true);
  return out;
}

/**
 * @param {Uint8Array} bytes a file made by encodeWav
 * @returns {{ sampleRate: number, channels: number, bits: number, samples: Int16Array }}
 */
export function parseWav(bytes) {
  const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const tag = (at) => String.fromCharCode(...bytes.subarray(at, at + 4));
  if (tag(0) !== "RIFF" || tag(8) !== "WAVE" || tag(36) !== "data") throw new Error("not a WAV");
  const n = v.getUint32(40, true) / 2;
  const samples = new Int16Array(n);
  for (let i = 0; i < n; i++) samples[i] = v.getInt16(HEADER + i * 2, true);
  return {
    sampleRate: v.getUint32(24, true),
    channels: v.getUint16(22, true),
    bits: v.getUint16(34, true),
    samples,
  };
}

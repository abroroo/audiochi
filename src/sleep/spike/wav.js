// Minimal 16-bit mono PCM WAV writer, used to make the silent loop for silentAudioHack.

/**
 * @param {Int16Array} pcm
 * @param {number} sampleRate
 * @returns {Uint8Array} complete WAV file bytes
 */
export function encodeWav(pcm, sampleRate) {
  const bytes = new Uint8Array(44 + pcm.length * 2);
  const view = new DataView(bytes.buffer);
  const text = (offset, s) => [...s].forEach((c, i) => view.setUint8(offset + i, c.charCodeAt(0)));
  text(0, "RIFF");
  view.setUint32(4, 36 + pcm.length * 2, true);
  text(8, "WAVE");
  text(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, 1, true); // mono
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  text(36, "data");
  view.setUint32(40, pcm.length * 2, true);
  pcm.forEach((v, i) => view.setInt16(44 + i * 2, v, true));
  return bytes;
}

/** @param {number} seconds @param {number} [sampleRate] @returns {Uint8Array} */
export function silentWav(seconds, sampleRate = 8000) {
  return encodeWav(new Int16Array(Math.round(seconds * sampleRate)), sampleRate);
}

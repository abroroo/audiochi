/**
 * The per-minute spectrum on a MinuteRecord (06 "spectrum", D38): mean dB per mel band,
 * quantised to one byte per band over [minDb, maxDb] and stored as base64 (32 bands = 44
 * characters; ~21 KB for an 8 h night), so it survives IndexedDB and JSON export alike.
 */

const B64 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";

/** @param {Uint8Array} bytes @returns {string} */
export function toBase64(bytes) {
  let s = "";
  for (let i = 0; i < bytes.length; i += 3) {
    const n = (bytes[i] << 16) | ((bytes[i + 1] ?? 0) << 8) | (bytes[i + 2] ?? 0);
    s += B64[(n >> 18) & 63] + B64[(n >> 12) & 63];
    s += i + 1 < bytes.length ? B64[(n >> 6) & 63] : "=";
    s += i + 2 < bytes.length ? B64[n & 63] : "=";
  }
  return s;
}

/** @param {string} s @returns {Uint8Array} */
export function fromBase64(s) {
  const clean = String(s).replace(/=+$/, "");
  const out = new Uint8Array(Math.floor((clean.length * 3) / 4));
  let o = 0;
  for (let i = 0; i < clean.length; i += 4) {
    const v = [0, 1, 2, 3].map((k) => (i + k < clean.length ? B64.indexOf(clean[i + k]) : 0));
    const n = (v[0] << 18) | (v[1] << 12) | (v[2] << 6) | v[3];
    if (o < out.length) out[o++] = (n >> 16) & 255;
    if (o < out.length) out[o++] = (n >> 8) & 255;
    if (o < out.length) out[o++] = n & 255;
  }
  return out;
}

/**
 * @param {ArrayLike<number>} meanDb one value per band
 * @param {{ minDb: number, maxDb: number }} range
 * @returns {string}
 */
export function encodeSpectrum(meanDb, { minDb, maxDb }) {
  const span = maxDb - minDb;
  const q = Uint8Array.from(meanDb, (db) =>
    Math.round(Math.min(1, Math.max(0, (db - minDb) / span)) * 255),
  );
  return toBase64(q);
}

/** @param {string|null|undefined} s @returns {Uint8Array|null} levels 0..255 per band */
export function decodeSpectrum(s) {
  return typeof s === "string" && s.length ? fromBase64(s) : null;
}

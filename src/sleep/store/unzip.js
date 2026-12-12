/**
 * Reads a store-only ZIP (our own ZIP export, zip.js) from its central directory, checking
 * each entry's CRC-32. Compressed entries are refused: this is not a general unzip.
 */
import { ERROR_CODES, SleepError } from "../core/errors";
import { crc32 } from "./zip";

const bad = (why) => new SleepError(ERROR_CODES.IMPORT_INVALID, `zip: ${why}`);

/** @returns {boolean} whether the bytes start like a ZIP file */
export const isZip = (b) =>
  b.length >= 4 && b[0] === 0x50 && b[1] === 0x4b && b[2] === 3 && b[3] === 4;

/**
 * Entries of a store-only ZIP, read from its central directory.
 * @param {Uint8Array} bytes
 * @returns {Map<string, Uint8Array>} name → bytes (views into `bytes`, not copies)
 */
export function readZip(bytes) {
  const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let eocd = -1;
  for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 22 - 65535); i--) {
    if (v.getUint32(i, true) === 0x06054b50) {
      eocd = i;
      break;
    }
  }
  if (eocd < 0) throw bad("no end of central directory");
  const count = v.getUint16(eocd + 10, true);
  let at = v.getUint32(eocd + 16, true);
  const out = new Map();
  const dec = new TextDecoder();
  for (let k = 0; k < count; k++) {
    if (at + 46 > bytes.length || v.getUint32(at, true) !== 0x02014b50) throw bad("bad entry");
    const method = v.getUint16(at + 10, true);
    const crc = v.getUint32(at + 16, true);
    const size = v.getUint32(at + 20, true);
    const nameLen = v.getUint16(at + 28, true);
    const skip = nameLen + v.getUint16(at + 30, true) + v.getUint16(at + 32, true);
    const local = v.getUint32(at + 42, true);
    const name = dec.decode(bytes.subarray(at + 46, at + 46 + nameLen));
    if (method !== 0) throw bad(`${name} is compressed`);
    const start = local + 30 + v.getUint16(local + 26, true) + v.getUint16(local + 28, true);
    const data = bytes.subarray(start, start + size);
    if (data.length !== size || crc32(data) !== crc) throw bad(`${name} is damaged`);
    out.set(name, data);
    at += 46 + skip;
  }
  return out;
}

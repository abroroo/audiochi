/**
 * A small store-only ZIP writer (06 "Export and import", phase 4): no compression (WAV clips
 * barely compress), UTF-8 names, CRC-32. Enough for our own exports: `export.json` plus
 * `clips/<clipId>.wav`. No ZIP64, so an archive must stay under 4 GB. Reader: unzip.js.
 */

const TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

/** CRC-32 of `bytes`, continuing from `crc` (pass the previous result for chunked data). */
export function crc32(bytes, crc = 0) {
  let c = ~crc >>> 0;
  for (let i = 0; i < bytes.length; i++) c = TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
  return ~c >>> 0;
}

const UTF8 = 0x0800; // general-purpose flag bit 11: names are UTF-8

/** DOS date and time of an instant (UTC; ZIP has no zone). */
function dosTime(ms) {
  const d = new Date(ms);
  const time = (d.getUTCHours() << 11) | (d.getUTCMinutes() << 5) | (d.getUTCSeconds() >> 1);
  const date = ((d.getUTCFullYear() - 1980) << 9) | ((d.getUTCMonth() + 1) << 5) | d.getUTCDate();
  return { time, date };
}

/**
 * Little-endian record: fields are [offset, value] for 16-bit and [offset, value, 32] for
 * 32-bit numbers; the name bytes follow at `size`.
 */
function record(size, fields, name = new Uint8Array(0)) {
  const b = new Uint8Array(size + name.length);
  const v = new DataView(b.buffer);
  for (const [at, x, bits] of fields) {
    if (bits === 32) v.setUint32(at, x, true);
    else v.setUint16(at, x, true);
  }
  b.set(name, size);
  return b;
}

/**
 * @param {{ now: number }} o modification time for every entry
 * @returns {{ header(name: string, size: number, crc: number): Uint8Array,
 *   finish(): Uint8Array }} push header(...) then the entry's bytes, then finish()
 */
export function createZipWriter({ now }) {
  const { time, date } = dosTime(now);
  const central = [];
  let offset = 0;
  return {
    header(name, size, crc) {
      const n = new TextEncoder().encode(name);
      const local = record(
        30,
        [
          [0, 0x04034b50, 32],
          [4, 20],
          [6, UTF8],
          [10, time],
          [12, date],
          [14, crc, 32],
          [18, size, 32],
          [22, size, 32],
          [26, n.length],
        ],
        n,
      );
      central.push(
        record(
          46,
          [
            [0, 0x02014b50, 32],
            [4, 20],
            [6, 20],
            [8, UTF8],
            [12, time],
            [14, date],
            [16, crc, 32],
            [20, size, 32],
            [24, size, 32],
            [28, n.length],
            [42, offset, 32],
          ],
          n,
        ),
      );
      offset += local.length + size;
      return local;
    },
    finish() {
      const size = central.reduce((s, d) => s + d.length, 0);
      const end = record(22, [
        [0, 0x06054b50, 32],
        [8, central.length],
        [10, central.length],
        [12, size, 32],
        [16, offset, 32],
      ]);
      const out = new Uint8Array(size + end.length);
      let at = 0;
      for (const d of [...central, end]) {
        out.set(d, at);
        at += d.length;
      }
      return out;
    },
  };
}

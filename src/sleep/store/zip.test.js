/** @jest-environment node */
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createZipWriter, crc32 } from "./zip";
import { isZip, readZip } from "./unzip";

const enc = new TextEncoder();

function build(files) {
  const zip = createZipWriter({ now: Date.UTC(2026, 11, 13, 8, 30) });
  const parts = [];
  for (const [name, bytes] of files)
    parts.push(zip.header(name, bytes.length, crc32(bytes)), bytes);
  parts.push(zip.finish());
  const out = new Uint8Array(parts.reduce((s, p) => s + p.length, 0));
  let at = 0;
  for (const p of parts) {
    out.set(p, at);
    at += p.length;
  }
  return out;
}

const hasUnzip = (() => {
  try {
    execFileSync("unzip", ["-v"], { stdio: "ignore" });
    return true;
  } catch {
    return false;
  }
})();

describe("store-only zip", () => {
  const files = [
    ["export.json", enc.encode('{"a":1}')],
    ["clips/clp_ä.wav", Uint8Array.from({ length: 3000 }, (_, i) => i % 251)],
    ["empty.txt", new Uint8Array(0)],
  ];

  it("computes the standard CRC-32, also in chunks", () => {
    expect(crc32(enc.encode("123456789"))).toBe(0xcbf43926);
    const b = enc.encode("hello world");
    expect(crc32(b.subarray(5), crc32(b.subarray(0, 5)))).toBe(crc32(b));
  });

  it("reads back what it wrote, names in UTF-8", () => {
    const zip = build(files);
    expect(isZip(zip)).toBe(true);
    expect(isZip(enc.encode("{}"))).toBe(false);
    const back = readZip(zip);
    expect([...back.keys()]).toEqual(files.map((f) => f[0]));
    for (const [name, bytes] of files) expect([...back.get(name)]).toEqual([...bytes]);
  });

  it("refuses damaged and compressed archives", () => {
    const zip = build(files);
    const damaged = zip.slice();
    damaged[30 + "export.json".length + 2] ^= 0xff;
    expect(() => readZip(damaged)).toThrow(/damaged/);
    const deflated = zip.slice();
    const dir = zip.length - 22 - (46 * 3 + files.reduce((s, f) => s + enc.encode(f[0]).length, 0));
    deflated[dir + 10] = 8;
    expect(() => readZip(deflated)).toThrow(/compressed/);
    expect(() => readZip(enc.encode("not a zip at all, sorry"))).toThrow(/end of central/);
  });

  (hasUnzip ? it : it.skip)("is a valid archive for the system unzip", () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "zip-"));
    const file = path.join(dir, "t.zip");
    fs.writeFileSync(file, build(files));
    const out = execFileSync("unzip", ["-t", file]).toString();
    expect(out).toMatch(/No errors detected/);
    fs.rmSync(dir, { recursive: true });
  });
});

/** @jest-environment node */
import { encodeWav, parseWav } from "./wav";

describe("wav", () => {
  it("encodes 16 kHz mono 16-bit PCM with a 44-byte header and parses it back", () => {
    const pcm = Int16Array.from([0, 1, -1, 32767, -32768]);
    const bytes = encodeWav(pcm, 16000);
    expect(bytes.byteLength).toBe(44 + 10);
    expect(String.fromCharCode(...bytes.subarray(0, 4))).toBe("RIFF");
    const v = new DataView(bytes.buffer);
    expect(v.getUint32(4, true)).toBe(36 + 10);
    expect(v.getUint32(28, true)).toBe(32000);
    const back = parseWav(bytes);
    expect(back).toMatchObject({ sampleRate: 16000, channels: 1, bits: 16 });
    expect([...back.samples]).toEqual([...pcm]);
  });

  it("is 32 KB per second, so a 10 s clip is about 320 KB", () => {
    expect(encodeWav(new Int16Array(160000), 16000).byteLength).toBe(320044);
  });

  it("rejects bytes that are not a WAV", () => {
    expect(() => parseWav(new Uint8Array(44))).toThrow(/not a WAV/);
  });
});

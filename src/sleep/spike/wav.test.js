import { encodeWav, silentWav } from "./wav";

describe("wav", () => {
  it("writes a valid header and little-endian samples", () => {
    const bytes = encodeWav(Int16Array.from([1, -1]), 8000);
    const view = new DataView(bytes.buffer);
    const tag = (o) => String.fromCharCode(...bytes.slice(o, o + 4));
    expect(tag(0)).toBe("RIFF");
    expect(tag(8)).toBe("WAVE");
    expect(tag(36)).toBe("data");
    expect(view.getUint32(24, true)).toBe(8000);
    expect(view.getUint32(40, true)).toBe(4);
    expect(view.getInt16(44, true)).toBe(1);
    expect(view.getInt16(46, true)).toBe(-1);
  });
  it("makes silence of the right length", () => {
    const bytes = silentWav(1, 8000);
    expect(bytes.length).toBe(44 + 16000);
    expect(bytes.slice(44).every((b) => b === 0)).toBe(true);
  });
});

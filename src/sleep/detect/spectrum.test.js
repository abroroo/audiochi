/** @jest-environment node */
import { createSpectrumMeter } from "./spectrum";
import { decodeSpectrum, encodeSpectrum, fromBase64, toBase64 } from "../analytics/spectrum";
import { createMinuteAggregator } from "../analytics/minuteAggregator";
import { makeConfig } from "../core/config";

const SR = 16000;
const tone = (hz, amp = 0.5, n = 1600) =>
  Float32Array.from({ length: n }, (_, i) => amp * Math.sin((2 * Math.PI * hz * i) / SR));
const meter = () => createSpectrumMeter({ sampleRate: SR, nFft: 512, bands: 32, fMin: 50, fMax: 7600 });
const peak = (db) => db.indexOf(Math.max(...db));

describe("block spectrum (D38)", () => {
  it("a low hum peaks in the bass bands, a whistle in the treble", () => {
    const m = meter();
    const low = peak([...m.push(tone(110))]);
    const high = peak([...m.push(tone(5000))]);
    expect(low).toBeLessThan(6);
    expect(high).toBeGreaterThan(24);
  });

  it("silence sits at the floor; louder sound is higher in every band it covers", () => {
    const m = meter();
    expect(Math.max(...m.push(new Float32Array(1600)))).toBe(-100);
    const quiet = m.push(tone(300, 0.01))[peak([...m.push(tone(300, 0.01))])];
    const loud = m.push(tone(300, 0.5))[peak([...m.push(tone(300, 0.5))])];
    expect(loud - quiet).toBeCloseTo(34, 0); // 50× amplitude = +34 dB
  });
});

describe("spectrum on the minute record", () => {
  it("base64 round trip at any length; one byte per band over the range", () => {
    for (const n of [1, 2, 3, 31, 32]) {
      const b = Uint8Array.from({ length: n }, (_, i) => (i * 37) % 256);
      expect([...fromBase64(toBase64(b))]).toEqual([...b]);
    }
    const s = encodeSpectrum([-100, -50, 0, 20, -200], { minDb: -100, maxDb: 0 });
    expect([...decodeSpectrum(s)]).toEqual([0, 128, 255, 255, 0]);
    expect(encodeSpectrum(new Array(32).fill(-60), { minDb: -100, maxDb: 0 })).toHaveLength(44);
    expect(decodeSpectrum(undefined)).toBeNull();
  });

  it("the aggregator adds the minute's mean spectrum, sampling every 10th block", () => {
    const out = [];
    const config = makeConfig();
    const agg = createMinuteAggregator({ config, sessionId: "s", onMinute: (m) => out.push(m) });
    for (let i = 1; i <= 600; i++) agg.pushBlock({ at: i * 100, dbfs: -50, floorDb: -60, pcm: tone(110) });
    agg.pushBlock({ at: 60100, dbfs: -50, floorDb: -60 }); // no pcm: no spectrum for minute 2
    agg.flush();
    const [first, second] = out;
    const levels = decodeSpectrum(first.spectrum);
    expect(levels).toHaveLength(32);
    expect(peak([...levels])).toBeLessThan(6);
    expect(second.spectrum).toBeUndefined();
    const off = makeConfig({ landscape: { bands: 0 } });
    const none = [];
    const b = createMinuteAggregator({ config: off, sessionId: "s", onMinute: (m) => none.push(m) });
    b.pushBlock({ at: 100, dbfs: -50, floorDb: -60, pcm: tone(110) });
    b.flush();
    expect(none[0].spectrum).toBeUndefined();
  });
});

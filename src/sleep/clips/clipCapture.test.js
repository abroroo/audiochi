/** @jest-environment node */
import { createClipCapture } from "./clipCapture";
import { makeConfig } from "../core/config";

const config = makeConfig();
const RATE = 16000;
const BLOCK = 1600;

/** Push blocks whose samples encode their block number, from block `from` to `to` (excl). */
function feed(cap, from, to, t0 = 0) {
  for (let b = from; b < to; b++)
    cap.push(new Float32Array(BLOCK).fill(b / 1000), t0 + (b + 1) * 100);
}
const blockOf = (s) => Math.round((s / 32767) * 1000);

describe("clip capture", () => {
  it("cuts [onset − pre-roll, end + post-roll] from the ring", () => {
    const cap = createClipCapture(config);
    feed(cap, 0, 100); // 10 s
    expect(cap.begin(5000 - 2000)).toBe(true);
    feed(cap, 100, 110);
    cap.end(6000 + 1000);
    expect(cap.ready()).toBe(true);
    const clip = cap.take();
    expect(clip.durationSec).toBeCloseTo(4);
    expect(clip.startAt).toBe(3000);
    expect(blockOf(clip.pcm[0])).toBe(30);
    expect(blockOf(clip.pcm[clip.pcm.length - 1])).toBe(69);
    expect(cap.active()).toBe(false);
  });

  it("caps a long event at clips.maxSec and copies before the ring overwrites it", () => {
    const cap = createClipCapture(config);
    feed(cap, 0, 30);
    cap.begin(1000);
    feed(cap, 30, 400); // 37 s later: the ring (14 s) has long moved on
    cap.end(39000);
    const clip = cap.take();
    expect(clip.durationSec).toBe(10);
    expect(blockOf(clip.pcm[0])).toBe(10);
  });

  it("waits for post-roll; take(force) cuts what exists when audio stops", () => {
    const cap = createClipCapture(config);
    feed(cap, 0, 50);
    cap.begin(3000);
    cap.end(5500);
    expect(cap.ready()).toBe(false);
    const clip = cap.take(true);
    expect(clip.durationSec).toBeCloseTo(2);
  });

  it("does not reach pre-roll across a gap in the audio", () => {
    const cap = createClipCapture(config);
    feed(cap, 0, 50);
    feed(cap, 50, 60, 60000); // a minute later
    cap.begin(60000 + 5100 - 2000);
    feed(cap, 60, 80, 60000);
    cap.end(60000 + 6500);
    const clip = cap.take();
    expect(blockOf(clip.pcm[0])).toBe(50);
  });

  it("returns nothing before any audio, and after cancel", () => {
    const cap = createClipCapture(config);
    expect(cap.begin(0)).toBe(false);
    feed(cap, 0, 10);
    cap.begin(0);
    cap.cancel();
    expect(cap.take(true)).toBeNull();
  });
});

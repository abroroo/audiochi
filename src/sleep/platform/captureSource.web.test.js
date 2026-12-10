/** @jest-environment node */
import { createWebCaptureSource } from "./captureSource.web";

function fakeTrack() {
  const l = {};
  return {
    l,
    stop: jest.fn(),
    addEventListener: (t, h) => (l[t] = h),
    removeEventListener: (t) => delete l[t],
  };
}

describe("web capture source", () => {
  it("opens with processing off, forwards track events and stops tracks", async () => {
    const track = fakeTrack();
    const stream = { getAudioTracks: () => [track], getTracks: () => [track] };
    const mediaDevices = {
      getUserMedia: jest.fn(async () => stream),
      addEventListener: jest.fn(),
      removeEventListener: jest.fn(),
    };
    const src = createWebCaptureSource({ mediaDevices });
    const seen = [];
    src.onTrackEvent((e) => seen.push(e));
    await src.open({ autoGainControl: false });
    expect(mediaDevices.getUserMedia).toHaveBeenCalledWith({
      audio: { channelCount: 1, autoGainControl: false },
    });
    track.l.mute();
    track.l.ended();
    expect(seen).toEqual(["mute", "ended"]);
    src.close();
    expect(track.stop).toHaveBeenCalled();
    expect(track.l).toEqual({});
    const off = src.onDeviceChange(() => {});
    off();
    expect(mediaDevices.removeEventListener).toHaveBeenCalled();
  });

  it("maps getUserMedia errors to codes", async () => {
    const mediaDevices = {
      getUserMedia: async () => {
        throw Object.assign(new Error("no"), { name: "NotAllowedError" });
      },
    };
    await expect(createWebCaptureSource({ mediaDevices }).open({})).rejects.toMatchObject({
      code: "permissionDenied",
    });
  });
});

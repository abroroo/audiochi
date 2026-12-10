/**
 * Web capture source: getUserMedia with AGC, noise suppression and echo cancellation off
 * (they pump the noise floor and erase quiet snoring), plus track and device events.
 */
import { SleepError, micErrorCode } from "../core/errors";

/**
 * @param {{ mediaDevices: MediaDevices }} deps
 * @returns {{ open(c: object): Promise<{ stream: MediaStream }>, close(): void,
 *   onTrackEvent(fn: Function): () => void, onDeviceChange(fn: Function): () => void }}
 */
export function createWebCaptureSource({ mediaDevices }) {
  const trackFns = new Set();
  let stream = null;
  let detach = () => {};

  function attach(track) {
    const on = (type) => () => trackFns.forEach((fn) => fn(type));
    const handlers = { mute: on("mute"), unmute: on("unmute"), ended: on("ended") };
    Object.entries(handlers).forEach(([t, h]) => track.addEventListener(t, h));
    return () => Object.entries(handlers).forEach(([t, h]) => track.removeEventListener(t, h));
  }

  return {
    async open(constraints) {
      try {
        stream = await mediaDevices.getUserMedia({ audio: { channelCount: 1, ...constraints } });
      } catch (err) {
        throw new SleepError(micErrorCode(err), err?.message || "microphone failed", {
          cause: err,
        });
      }
      const [track] = stream.getAudioTracks();
      if (track) detach = attach(track);
      return { stream };
    },
    close() {
      detach();
      detach = () => {};
      stream?.getTracks().forEach((t) => t.stop());
      stream = null;
    },
    onTrackEvent(fn) {
      trackFns.add(fn);
      return () => trackFns.delete(fn);
    },
    onDeviceChange(fn) {
      const h = () => fn();
      mediaDevices.addEventListener?.("devicechange", h);
      return () => mediaDevices.removeEventListener?.("devicechange", h);
    },
  };
}

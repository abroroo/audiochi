/**
 * Canvas + audio → video, shared by the "Caught you" card and the wrapped story (D32, D37):
 * canvas.captureStream + clip audio scheduled on a MediaStreamAudioDestinationNode +
 * MediaRecorder (mp4 first, for iOS and sharing; then webm). Real time: a 20 s story takes
 * 20 s. iOS: create and resume the AudioContext inside a tap (`prepare`), before any await.
 */
import { decodeClip } from "./clipAudio.web";

export const MIMES = Object.freeze([
  "video/mp4;codecs=avc1,mp4a.40.2",
  "video/mp4",
  "video/webm;codecs=vp9,opus",
  "video/webm;codecs=vp8,opus",
  "video/webm",
]);
const STALL_MS = 3000; // the audio clock did not move: give up (caller falls back to a picture)
const LEAD = 0.15; // seconds of first frame before t = 0

/** @param {{ g: any }} deps  g = window */
export function createRecorder({ g }) {
  const AC = g.AudioContext || g.webkitAudioContext;
  const MR = g.MediaRecorder;
  const pickMime = () => (MR?.isTypeSupported ? MIMES.find((m) => MR.isTypeSupported(m)) : null);
  const canVideo = () =>
    !!(AC && MR && g.MediaStream && pickMime()) &&
    typeof g.HTMLCanvasElement?.prototype.captureStream === "function";
  /** `c` may be a getter: a preview canvas can mount after the tap that started the work. */
  const canvasFor = (c, w, h) => {
    const cv = (typeof c === "function" ? c() : c) || g.document.createElement("canvas");
    cv.width = w;
    cv.height = h;
    return cv;
  };

  const running = async (ctx) => {
    if (ctx.state !== "running") await ctx.resume();
  };

  return {
    canVideo,
    mime: pickMime,
    canvasFor,
    /** Call inside a tap, before any await. @returns {{ ctx: AudioContext }|null} */
    prepare(needVideo = true) {
      if (!AC || (needVideo && !canVideo())) return null;
      try {
        const ctx = new AC();
        ctx.resume?.().catch(() => {});
        return { ctx };
      } catch {
        return null;
      }
    },
    release(prep) {
      prep?.ctx?.close?.().catch(() => {});
    },

    /**
     * @param {{ prep: { ctx: AudioContext }, canvas?: any, width: number, height: number,
     *   fps: number, totalSec: number, audio?: { wav: any, at: number, dur: number }[],
     *   draw: (c2d: CanvasRenderingContext2D, t: number) => void,
     *   onProgress?: (p: number) => void }} o
     * @returns {Promise<{ blob: Blob, ext: string }>}
     */
    async record({ prep, canvas, width, height, fps, totalSec, audio = [], draw, onProgress }) {
      const { ctx } = prep;
      await running(ctx);
      const buffers = await Promise.all(audio.map((a) => decodeClip(ctx, a.wav)));
      const c2d = canvasFor(canvas, width, height).getContext("2d");
      draw(c2d, 0);
      const dest = ctx.createMediaStreamDestination();
      const video = c2d.canvas.captureStream(fps);
      const tracks = [...video.getVideoTracks(), ...dest.stream.getAudioTracks()];
      const mimeType = pickMime();
      const rec = new MR(new g.MediaStream(tracks), {
        mimeType,
        videoBitsPerSecond: 2_500_000,
        audioBitsPerSecond: 128_000,
      });
      const chunks = [];
      rec.ondataavailable = (e) => e.data?.size && chunks.push(e.data);
      const stopped = new Promise((res, rej) => {
        rec.onstop = res;
        rec.onerror = (e) => rej(e?.error || new Error("recorder failed"));
      });
      try {
        rec.start(250);
        const t0 = ctx.currentTime + LEAD;
        // a silent source keeps the audio track running between clips (silence, not a gap)
        const hush = ctx.createGain();
        hush.gain.value = 0;
        const bed = ctx.createOscillator();
        bed.connect(hush).connect(dest);
        bed.start();
        bed.stop(t0 + totalSec + 0.5);
        buffers.forEach((buffer, i) => {
          const src = ctx.createBufferSource();
          src.buffer = buffer;
          src.connect(dest);
          src.start(t0 + audio[i].at, 0, Math.min(buffer.duration, audio[i].dur));
        });
        await animate({ g, ctx, t0, totalSec, draw: (t) => draw(c2d, t), onProgress });
        rec.stop();
        await stopped;
      } finally {
        tracks.forEach((t) => t.stop());
        if (rec.state !== "inactive") rec.stop();
      }
      const type = mimeType.split(";")[0];
      const blob = new g.Blob(chunks, { type });
      if (!blob.size) throw new Error("empty video");
      return { blob, ext: type === "video/mp4" ? "mp4" : "webm" };
    },

    /** One frame as a PNG. @returns {Promise<Blob>} */
    async still({ canvas, width, height, draw }) {
      const cv = canvasFor(canvas, width, height);
      draw(cv.getContext("2d"));
      return new Promise((res, rej) =>
        cv.toBlob((b) => (b ? res(b) : rej(new Error("no image"))), "image/png"),
      );
    },

  };
}

/** Redraw every frame from the audio clock until `totalSec` have played. */
function animate({ g, ctx, t0, totalSec, draw, onProgress }) {
  const raf = g.requestAnimationFrame?.bind(g) || ((fn) => g.setTimeout(fn, 33));
  return new Promise((resolve, reject) => {
    let last = ctx.currentTime;
    let lastMove = g.performance.now();
    const frame = () => {
      const now = ctx.currentTime;
      if (now !== last) [last, lastMove] = [now, g.performance.now()];
      else if (g.performance.now() - lastMove > STALL_MS) return reject(new Error("audio stalled"));
      const t = Math.max(0, now - t0);
      draw(Math.min(t, totalSec));
      onProgress?.(Math.min(1, t / totalSec));
      if (t >= totalSec) resolve();
      else raf(frame);
    };
    raf(frame);
  });
}

/**
 * Makes the "Caught you" card as a short video, or a PNG when video cannot work (D32), on the
 * shared recorder (recorder.web.js). iOS: `prepare` inside the tap; Safari records video/mp4;
 * the clip plays in real time (a 10 s clip takes about 10 s to make).
 */
import { drawCard } from "./cardDraw.web";
import { createRecorder } from "./recorder.web";

const LEAD = 0.15; // the recorder starts audio this long after the first frame

/** @param {{ g: any, recorder?: any }} deps  g = window */
export function createCardMaker({ g, recorder = createRecorder({ g }) }) {
  return {
    canVideo: recorder.canVideo,
    mime: recorder.mime,
    /** Call inside the tap, before any await. @returns {{ ctx: AudioContext }|null} */
    prepare: () => recorder.prepare(),
    release: recorder.release,

    /**
     * `canvas` may be a getter: the preview canvas mounts after the tap that started this.
     * @param {{ prep: { ctx: AudioContext }, canvas?: any, layout: any,
     *   peaks: number[], wav: { bytes: Uint8Array, samples: Int16Array, sampleRate: number },
     *   maxSec: number, fps: number, onProgress?: (p: number) => void }} o
     * @returns {Promise<{ blob: Blob, ext: string }>}
     */
    video({ prep, canvas, layout, peaks, wav, maxSec, fps, onProgress }) {
      const dur = Math.min(wav.samples.length / wav.sampleRate, maxSec);
      return recorder.record({
        prep,
        canvas,
        width: layout.width,
        height: layout.height,
        fps,
        totalSec: dur + 0.4,
        audio: [{ wav, at: 0, dur }],
        draw: (c2d, t) => drawCard(c2d, layout, peaks, Math.min(1, t / dur), t + LEAD, dur),
        onProgress,
      });
    },

    /** The finished card as a PNG. @returns {Promise<Blob>} */
    image({ canvas, layout, peaks }) {
      const { width, height } = layout;
      const draw = (c) => drawCard(c, layout, peaks, 1, 1);
      return recorder.still({ canvas, width, height, draw });
    },
  };
}

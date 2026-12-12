/**
 * The wrapped story as one 9:16 video (D37) on the shared recorder: each slide for its part of
 * the timeline, the clip's audio under clip slides and silence elsewhere (no music). Falls
 * back to a PNG of the outro card.
 */
import { drawSlide } from "./slideDraw.web";
import { createRecorder } from "./recorder.web";

const CLIP_LEAD = 0.25; // a clip starts just after its slide has come in

const partAt = (parts, t) => {
  let i = 0;
  while (i < parts.length - 1 && t >= parts[i + 1].start) i++;
  return i;
};
const clamp = (x) => Math.min(1, Math.max(0, x));

/** @param {{ g: any, recorder?: any }} deps */
export function createWrappedMaker({ g, recorder = createRecorder({ g }) }) {
  return {
    canVideo: recorder.canVideo,
    /** Call inside the tap, before any await. */
    prepare: () => recorder.prepare(),
    release: recorder.release,

    /**
     * @param {{ prep: any, canvas?: any, layouts: any[], peaks: (number[]|null)[],
     *   timeline: { parts: { start: number, dur: number, clip: boolean }[], total: number },
     *   audio: { index: number, wav: any }[], fps: number, reduced?: boolean,
     *   art?: (index: number, t: number) => any, onProgress?: (p: number) => void }} o
     * @returns {Promise<{ blob: Blob, ext: string }>}
     */
    video(o) {
      const { prep, canvas, layouts, peaks, timeline, audio, fps, reduced = false, art } = o;
      const { parts, total } = timeline;
      const draw = (c2d, t) => {
        const i = partAt(parts, t);
        const local = t - parts[i].start;
        const clipP = parts[i].clip ? clamp((local - CLIP_LEAD) / (parts[i].dur - CLIP_LEAD)) : 0;
        const seg = { index: i, count: parts.length, progress: clamp(local / parts[i].dur) };
        const pic = layouts[i].art && art ? art(i, local) : null;
        drawSlide(c2d, layouts[i], { t: local, clipP, peaks: peaks[i], reduced, seg, art: pic });
      };
      return recorder.record({
        prep,
        canvas,
        width: layouts[0].width,
        height: layouts[0].height,
        fps,
        totalSec: total,
        audio: audio.map(({ index, wav }) => ({
          wav,
          at: parts[index].start + CLIP_LEAD,
          dur: Math.max(0.1, parts[index].dur - CLIP_LEAD),
        })),
        draw,
        onProgress: o.onProgress,
      });
    },

    /** The outro card as a PNG. @returns {Promise<Blob>} */
    image({ canvas, layout, count }) {
      const seg = { index: count - 1, count, progress: 1 };
      const draw = (c2d) => drawSlide(c2d, layout, { t: 10, reduced: true, seg });
      return recorder.still({ canvas, width: layout.width, height: layout.height, draw });
    },
  };
}

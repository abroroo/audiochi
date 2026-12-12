"use client";
/**
 * Story player (07 "Wrapped", D36): one slide at a time on a canvas, auto-advancing after its
 * hold time or when its clip finishes; next, back, pause (hold) and resume. Clips play on the
 * context unlocked by the tap that opened the story; without sound the slide still times out.
 * Reduced motion: no entrance animation.
 */
import { useCallback, useEffect, useRef, useState } from "react";

const CLIP_LEAD = 0.5; // seconds before a slide's clip starts

const reducedMotion = () =>
  typeof window !== "undefined" &&
  !!window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;

/**
 * @param {{ slides: any[], layouts: any[], api: any, draw: Function|null,
 *   art?: ((index: number, t: number) => any)|null }} o  art = the landscape frames (D38)
 */
export default function useStoryPlayer({ slides, layouts, api, draw, art = null }) {
  const canvasRef = useRef(null);
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [ended, setEnded] = useState(false);
  const run = useRef({ t: 0, last: null, clip: null, handle: null, wanted: -1 });
  const count = slides.length;

  const go = useCallback(
    (i) => {
      const r = run.current;
      r.handle?.stop();
      Object.assign(r, { t: 0, last: null, clip: null, handle: null, wanted: -1 });
      setEnded(i >= count);
      setIndex(Math.max(0, Math.min(count - 1, i)));
    },
    [count],
  );

  // load and start the clip of a clip slide
  useEffect(() => {
    const s = slides[index];
    const r = run.current;
    if (!s?.clip || !api) return undefined;
    let live = true;
    r.wanted = index;
    api.clip(s.clip.clipId, layouts[index].wave?.bars ?? 40).then(async (clip) => {
      if (!live || !clip) return;
      r.clip = clip;
      if (api.audible()) r.handle = await clip.play().catch(() => null);
    });
    return () => {
      live = false;
    };
  }, [index, slides, layouts, api]);

  // the frame loop
  useEffect(() => {
    if (!draw || !count) return undefined;
    const reduced = reducedMotion();
    let id = 0;
    const frame = (now) => {
      const r = run.current;
      const s = slides[index];
      if (r.last !== null && !paused && !ended) r.t += (now - r.last) / 1000;
      r.last = now;
      const clipSec = r.clip ? Math.min(r.clip.durationSec, 8) : null;
      const hold = clipSec ? clipSec + CLIP_LEAD + 0.5 : s.holdSec;
      const heard = r.handle ? r.handle.elapsed() : r.t - CLIP_LEAD;
      const clipP = clipSec ? Math.min(1, Math.max(0, heard / clipSec)) : 0;
      const seg = { index, count, progress: Math.min(1, r.t / hold) };
      const ctx = canvasRef.current?.getContext("2d");
      const pic = s.landscape && art ? art(index, r.t) : null;
      const frameData = { t: r.t, clipP, peaks: r.clip?.peaks, reduced, seg, art: pic };
      if (ctx) draw(ctx, layouts[index], frameData);
      if (r.t >= hold && !paused && !ended) {
        if (index < count - 1) go(index + 1);
        else setEnded(true);
      }
      id = requestAnimationFrame(frame);
    };
    id = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(id);
  }, [draw, art, slides, layouts, index, paused, ended, count, go]);

  useEffect(() => () => run.current.handle?.stop(), []);

  const pause = useCallback(() => {
    setPaused(true);
    api?.pause();
  }, [api]);
  const resume = useCallback(() => {
    setPaused(false);
    api?.resume();
  }, [api]);

  return {
    canvasRef,
    index,
    count,
    paused,
    ended,
    slide: slides[index] ?? null,
    next: () => (index < count - 1 ? go(index + 1) : setEnded(true)),
    prev: () => go(index - 1),
    restart: () => go(0),
    /** Sound was locked (page opened without a tap): unlock and replay this slide. */
    soundOn: () => {
      api?.unlock();
      go(index);
    },
    audible: () => !!api?.audible(),
    pause,
    resume,
  };
}

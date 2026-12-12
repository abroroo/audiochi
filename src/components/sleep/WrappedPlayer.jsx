"use client";
/**
 * The wrapped story player (07 "Wrapped", D36): full screen, tap right or left for next or
 * back, hold to pause, swipe down or ✕ to close, keyboard arrows / space / Esc. The slide is
 * drawn on a 9:16 canvas; its words are also in a live region for screen readers.
 */
import { useEffect, useRef } from "react";
import useStoryPlayer from "../../hooks/sleep/useStoryPlayer";
import useWrappedShare from "../../hooks/sleep/useWrappedShare";
import WrappedSharePanel from "./WrappedSharePanel";

const HOLD_MS = 250;
const TOP = "z-20 flex shrink-0 justify-end gap-1 px-2 pb-1 pt-[max(6px,env(safe-area-inset-top))]";
const SWIPE_PX = 80;
const bare = (t) => t.replace(/[.?!]$/, "");
const spoken = (s) => [s.eyebrow, `${s.big} ${s.unit}`.trim(), ...s.lines].map(bare).join(". ");

/** @param {{ w: any }} props  w = useWrapped() (ready) */
export default function WrappedPlayer({ w }) {
  const slides = w.story.slides;
  const p = useStoryPlayer({ slides, layouts: w.layouts, api: w.api, draw: w.draw, art: w.art });
  const x = useWrappedShare({ story: w.story, api: w.api, art: w.art });
  const press = useRef(null);
  const sharing = x.share.state !== "idle";
  const { pause, resume } = p;

  useEffect(() => (sharing ? pause() : resume()), [sharing, pause, resume]);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === "ArrowRight") p.next();
      else if (e.key === "ArrowLeft") p.prev();
      else if (e.key === "Escape") w.close();
      else if (e.key === " ") (p.paused ? p.resume : p.pause)();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [p, w]);

  const down = (e) => {
    const timer = setTimeout(() => {
      press.current.held = true;
      p.pause();
    }, HOLD_MS);
    press.current = { x: e.clientX, y: e.clientY, held: false, timer };
  };
  const up = (e) => {
    const pr = press.current;
    press.current = null;
    if (!pr) return;
    clearTimeout(pr.timer);
    if (pr.held) return p.resume();
    if (e.clientY - pr.y > SWIPE_PX) return w.close();
    w.api?.unlock(); // a tap also wakes the sound (iOS)
    const box = e.currentTarget.getBoundingClientRect();
    if (e.clientX - box.left < box.width * 0.3) p.prev();
    else p.next();
  };
  const cancel = () => {
    if (press.current?.held) p.resume();
    if (press.current) clearTimeout(press.current.timer);
    press.current = null;
  };

  const s = p.slide;
  return (
    <div className="fixed inset-0 z-50 flex flex-col" style={{ background: s.theme.bg }}>
      <div className={TOP}>
        <button
          type="button"
          className="btn btn--small border-transparent bg-black/30"
          onClick={() => (p.paused ? p.resume() : p.pause())}
        >
          {p.paused ? "Play" : "Pause"}
        </button>
        <button
          type="button"
          aria-label="Close"
          className="btn btn--small w-11 border-transparent bg-black/30 text-lg"
          onClick={w.close}
        >
          ✕
        </button>
      </div>
      <div
        className="relative min-h-0 flex-1 touch-none select-none"
        onPointerDown={down}
        onPointerUp={up}
        onPointerCancel={cancel}
      >
        <canvas
          ref={p.canvasRef}
          width={w.layouts[0].width}
          height={w.layouts[0].height}
          className="absolute inset-0 h-full w-full object-contain"
          aria-hidden="true"
        />
      </div>
      <p className="sr-only" aria-live="polite">
        {`Slide ${p.index + 1} of ${p.count}. ${spoken(s)}`}
      </p>
      {s.clip && !p.audible() && (
        <button
          type="button"
          className="btn absolute left-1/2 top-[62%] z-20 -translate-x-1/2 bg-black/50"
          onClick={p.soundOn}
        >
          🔊 Tap for sound
        </button>
      )}
      <div className="z-10 flex gap-2 px-4 pb-[max(12px,env(safe-area-inset-bottom))] pt-2">
        <button type="button" className="btn btn--accent flex-1 !min-h-[52px]" onClick={x.start}>
          Share my wrapped
        </button>
        {p.ended && (
          <button type="button" className="btn !min-h-[52px] bg-black/30" onClick={p.restart}>
            Replay
          </button>
        )}
      </div>
      <WrappedSharePanel x={x} />
    </div>
  );
}

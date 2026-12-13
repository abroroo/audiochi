"use client";
/**
 * A silent product film (rendered with Remotion from real app footage, see video/README.md).
 * The box has a fixed aspect ratio and shows the poster underneath, so nothing shifts while
 * it loads. It plays only while on screen, never under prefers-reduced-motion (the poster
 * stays, with a Play button), and always has a pause/play button (WCAG 2.2.2).
 */
import { useEffect, useRef, useState } from "react";

const reducedMotion = () => !!window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;

/**
 * @param {{ sources: { src: string, type: string, media?: string }[],
 *   poster: { src: string, width: number, height: number, portrait?: { src: string,
 *   media: string, width: number, height: number } }, label: string, eager?: boolean,
 *   className?: string }} props
 *   sources: in the order the browser should try them (a `media` one first, for the portrait
 *   cut); eager: the hero (preload metadata), else nothing loads until it is near the screen
 */
export default function LoopVideo({ sources, poster, label, eager = false, className = "" }) {
  const ref = useRef(null);
  const userPaused = useRef(false);
  const [playing, setPlaying] = useState(false);
  const [shown, setShown] = useState(false); // first frame painted: fade the video in

  useEffect(() => {
    const v = ref.current;
    if (!v || reducedMotion() || !window.IntersectionObserver) return undefined;
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting && !userPaused.current) v.play()?.catch?.(() => {});
        else if (!e.isIntersecting) v.pause();
      },
      { threshold: 0.2 },
    );
    io.observe(v);
    return () => io.disconnect();
  }, []);

  const toggle = () => {
    const v = ref.current;
    if (!v) return;
    if (v.paused) {
      userPaused.current = false;
      v.play()?.catch?.(() => {});
    } else {
      userPaused.current = true;
      v.pause();
    }
  };

  return (
    <div className={`group relative overflow-hidden bg-[var(--bg)] ${className}`}>
      <picture>
        {poster.portrait && (
          <source
            media={poster.portrait.media}
            srcSet={poster.portrait.src}
            width={poster.portrait.width}
            height={poster.portrait.height}
          />
        )}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={poster.src}
          width={poster.width}
          height={poster.height}
          alt=""
          loading={eager ? "eager" : "lazy"}
          decoding="async"
          className="absolute inset-0 h-full w-full object-cover"
        />
      </picture>
      <video
        ref={ref}
        aria-label={label}
        muted
        loop
        playsInline
        preload={eager ? "metadata" : "none"}
        onPlaying={() => {
          setShown(true);
          setPlaying(true);
        }}
        onPause={() => setPlaying(false)}
        className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-500 ${
          shown ? "opacity-100" : "opacity-0"
        }`}
      >
        {sources.map((s) => (
          <source key={s.src} src={s.src} type={s.type} media={s.media} />
        ))}
      </video>
      <button
        type="button"
        onClick={toggle}
        aria-label={playing ? `Pause: ${label}` : `Play: ${label}`}
        className={`absolute bottom-3 right-3 flex h-11 w-11 items-center justify-center rounded-full border border-white/15 bg-black/45 text-xs text-white/80 backdrop-blur transition-opacity hover:text-white focus-visible:opacity-100 ${
          playing ? "sm:opacity-0 sm:group-hover:opacity-100" : ""
        }`}
      >
        <span aria-hidden="true">{playing ? "❚❚" : "▶"}</span>
      </button>
    </div>
  );
}

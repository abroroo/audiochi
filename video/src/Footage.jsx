/**
 * Real screen footage from the app (captured by capture/capture.mjs at 390×844 @2x, 30 fps)
 * with the finger taps and drags recorded during capture drawn on top.
 */
import { AbsoluteFill, Freeze, OffthreadVideo, interpolate, staticFile, useCurrentFrame } from "remotion";
import meta from "./footage.json";
import { SCREEN } from "./Phone";

/** Source frame shown at composition frame f of a clip that starts at `from` with `rate`. */
const src = (f, from, rate) => from + f * rate;

/**
 * @param {{ name: keyof typeof meta, from?: number, rate?: number, taps?: boolean }} props
 *   from = first source frame; rate = playback speed
 */
export function Footage({ name, from = 0, rate = 1, taps = true }) {
  const f = useCurrentFrame();
  const s = src(f, from, rate);
  return (
    <AbsoluteFill style={{ width: SCREEN.w, height: SCREEN.h }}>
      <OffthreadVideo
        src={staticFile(`footage/${name}.mp4`)}
        trimBefore={from}
        playbackRate={rate}
        muted
        style={{ width: SCREEN.w, height: SCREEN.h }}
      />
      {taps && meta[name].taps.map((t, i) => <Touch key={i} t={t} s={s} />)}
    </AbsoluteFill>
  );
}

/** A still of one source frame (used to close loops seamlessly). */
export function FootageStill({ name, frame }) {
  return (
    <AbsoluteFill style={{ width: SCREEN.w, height: SCREEN.h }}>
      <Freeze frame={0}>
        <OffthreadVideo
          src={staticFile(`footage/${name}.mp4`)}
          trimBefore={frame}
          muted
          style={{ width: SCREEN.w, height: SCREEN.h }}
        />
      </Freeze>
    </AbsoluteFill>
  );
}

/** A soft fingertip: fades in before the press, dips on the press, follows a drag, fades out. */
function Touch({ t, s }) {
  const dur = t.frames || 0;
  const rel = s - t.frame;
  if (rel < -10 || rel > dur + 14) return null;
  const k = dur ? Math.min(1, Math.max(0, rel / dur)) : 0;
  const e = k < 0.5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2;
  const x = (t.to ? t.x + (t.to.x - t.x) * e : t.x) * SCREEN.w;
  const y = (t.to ? t.y + (t.to.y - t.y) * e : t.y) * SCREEN.h;
  const op = interpolate(rel, [-10, -4, dur + 4, dur + 14], [0, 1, 1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const press = dur ? 0.86 : interpolate(rel, [-4, 0, 6], [1, 0.82, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const ring = interpolate(rel, [0, 14], [0.6, 1.9], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const ringOp = dur ? 0 : interpolate(rel, [0, 3, 14], [0, 0.55, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const D = 38;
  return (
    <>
      <div
        style={{
          position: "absolute", left: x - D / 2, top: y - D / 2, width: D, height: D, borderRadius: D,
          border: "1.5px solid rgba(255,255,255,0.9)", opacity: ringOp, transform: `scale(${ring})`,
        }}
      />
      <div
        style={{
          position: "absolute", left: x - D / 2, top: y - D / 2, width: D, height: D, borderRadius: D,
          background: "rgba(255,255,255,0.32)", boxShadow: "0 0 0 1px rgba(255,255,255,0.55), 0 4px 18px rgba(0,0,0,0.35)",
          opacity: op, transform: `scale(${press})`,
        }}
      />
    </>
  );
}

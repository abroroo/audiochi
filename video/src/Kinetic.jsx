/** Kinetic type: words rise in on a spring with a blur, one after another, and lift away. */
import { interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { C, MONO, SANS } from "./theme";

/**
 * @param {{ kicker: string, text: string, accent?: string, dur: number, size: number,
 *   align?: "left"|"center", width: number }} props  accent = the trailing words drawn orange
 */
export function Kinetic({ kicker, text, accent = "", dur, size, align = "left", width }) {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const words = [...text.split(" ").filter(Boolean).map((w) => [w, false]), ...accent.split(" ").filter(Boolean).map((w) => [w, true])];
  const out = interpolate(f, [dur - 12, dur], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const kin = spring({ frame: f, fps, config: { damping: 200 }, durationInFrames: 18 });
  return (
    <div style={{ width, textAlign: align, opacity: 1 - out, transform: `translateY(${-out * 24}px)`, filter: `blur(${out * 6}px)` }}>
      <div
        style={{
          fontFamily: MONO, fontSize: size * 0.2, letterSpacing: "0.28em", textTransform: "uppercase",
          color: C.accent, opacity: kin, transform: `translateY(${(1 - kin) * 12}px)`, marginBottom: size * 0.34,
        }}
      >
        {kicker}
      </div>
      <div style={{ fontFamily: SANS, fontWeight: 700, fontSize: size, lineHeight: 1.04, letterSpacing: "-0.035em", color: C.text }}>
        {words.map(([w, acc], i) => {
          const p = spring({ frame: f - 4 - i * 2.2, fps, config: { damping: 18, stiffness: 120, mass: 0.6 } });
          return (
            <span key={i} style={{ display: "inline-block", whiteSpace: "pre" }}>
              <span
                style={{
                  display: "inline-block", color: acc ? C.accent : C.text, opacity: Math.min(1, p * 1.4),
                  transform: `translateY(${(1 - p) * size * 0.45}px)`, filter: `blur(${(1 - Math.min(1, p)) * 10}px)`,
                }}
              >
                {w}
              </span>
              {i < words.length - 1 ? " " : ""}
            </span>
          );
        })}
      </div>
    </div>
  );
}

/** The closing wordmark: "audiochi" with an orange dot pulse and the line under it. */
export function Wordmark({ size, dur, align = "center" }) {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const p = spring({ frame: f, fps, config: { damping: 16, stiffness: 90 } });
  const sub = spring({ frame: f - 10, fps, config: { damping: 200 } });
  const out = interpolate(f, [dur - 16, dur], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  return (
    <div style={{ textAlign: align, opacity: 1 - out }}>
      <div
        style={{
          fontFamily: SANS, fontWeight: 700, fontSize: size, letterSpacing: "-0.05em", color: C.text,
          transform: `scale(${0.92 + 0.08 * p})`, opacity: p, filter: `blur(${(1 - p) * 8}px)`,
        }}
      >
        audiochi<span style={{ color: C.accent }}>.</span>
      </div>
      <div
        style={{
          fontFamily: MONO, fontSize: size * 0.17, letterSpacing: "0.2em", textTransform: "uppercase",
          color: C.dim, marginTop: size * 0.18, opacity: sub, transform: `translateY(${(1 - sub) * 10}px)`,
        }}
      >
        see and hear your night · audiochi.abroro.com
      </div>
    </div>
  );
}

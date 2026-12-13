/** Night backdrop: near-black with a slow orange glow and a faint ridgeline drawn low. */
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from "remotion";
import { C } from "./theme";

export function Backdrop({ glow = [0.72, 0.5] }) {
  const f = useCurrentFrame();
  const { width, height, durationInFrames } = useVideoConfig();
  const t = (f / durationInFrames) * Math.PI * 2; // one full drift per loop: seamless
  const gx = glow[0] * 100 + Math.sin(t) * 3;
  const gy = glow[1] * 100 + Math.cos(t) * 3;
  const ridge = (k, amp, y0) => {
    const pts = [];
    for (let i = 0; i <= 64; i++) {
      const x = (i / 64) * width;
      const y = y0 - amp * (0.5 + 0.5 * Math.sin(i * 0.37 + k + t)) * Math.exp(-(((i - 20 - k * 6) / 14) ** 2)) -
        amp * 0.25 * Math.sin(i * 0.9 + k * 2 - t);
      pts.push(`${x.toFixed(1)},${y.toFixed(1)}`);
    }
    return `M0,${height} L${pts.join(" L")} L${width},${height} Z`;
  };
  return (
    <AbsoluteFill style={{ background: C.bg }}>
      <AbsoluteFill
        style={{
          background: `radial-gradient(ellipse 55% 60% at ${gx}% ${gy}%, rgba(251,146,60,0.16), rgba(251,146,60,0.04) 45%, rgba(7,6,12,0) 70%)`,
        }}
      />
      <svg width={width} height={height} style={{ position: "absolute", inset: 0, opacity: 0.5 }}>
        {[0, 1, 2].map((k) => (
          <path key={k} d={ridge(k, height * (0.06 + k * 0.025), height * (0.93 + k * 0.03))}
            fill={`rgba(251,146,60,${0.025 + k * 0.012})`} stroke={`rgba(251,146,60,${0.12 - k * 0.03})`} strokeWidth={1.2} />
        ))}
      </svg>
      <AbsoluteFill style={{ background: "radial-gradient(ellipse at center, rgba(0,0,0,0) 55%, rgba(0,0,0,0.45) 100%)" }} />
    </AbsoluteFill>
  );
}

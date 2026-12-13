/**
 * A short, seamless feature loop for the landing page: the phone fills a 4:5 tile, a slow
 * camera move frames the part that matters, and the last frames dissolve back into the first.
 */
import { AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { Backdrop } from "./Backdrop";
import { Footage, FootageStill } from "./Footage";
import { Phone } from "./Phone";

const BLEND = 14;

/**
 * @param {{ name: string, from: number, rate: number, cam: [number, number, number][] }} props
 *   cam = keyframes [frame, scale, focusY (0..1 of the screen)]
 */
export function Loop({ name, from, rate, cam }) {
  const f = useCurrentFrame();
  const { width, height, durationInFrames: D } = useVideoConfig();
  const at = (i) => interpolate(f, cam.map((c) => c[0]), cam.map((c) => c[i]), {
    extrapolateLeft: "clamp", extrapolateRight: "clamp",
    easing: (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2),
  });
  const s = at(1), fy = at(2);
  const pw = width * 0.62;
  const ph = ((pw - 2 * Math.round(pw * 0.032)) * 844) / 390 + 2 * Math.round(pw * 0.032);
  // keep the focus point at 45 % of the tile's height
  const ty = height * 0.45 - (ph * fy) * s;
  const top = Math.min(height * 0.07, ty);
  const blend = interpolate(f, [D - BLEND, D], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  return (
    <AbsoluteFill>
      <Backdrop glow={[0.5, 0.55]} />
      <div style={{ position: "absolute", left: (width - pw * s) / 2, top, transform: `scale(${s})`, transformOrigin: "0 0" }}>
        <Phone width={pw}>
          <Footage name={name} from={from} rate={rate} />
          <AbsoluteFill style={{ opacity: blend }}>
            <FootageStill name={name} frame={from} />
          </AbsoluteFill>
        </Phone>
      </div>
    </AbsoluteFill>
  );
}

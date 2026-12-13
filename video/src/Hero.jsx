/**
 * The landing hero film: the real app on a phone, with one line of type per beat.
 * `vertical` lays it out for 9:16 (mobile hero, social).
 */
import { AbsoluteFill, Sequence, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { Backdrop } from "./Backdrop";
import { Footage } from "./Footage";
import { Kinetic, Wordmark } from "./Kinetic";
import { Phone } from "./Phone";

const X = 10; // crossfade between clips on the phone, frames

/** [from, to, kicker, text, accent, size, footage] — sizes are for 1080 px tall. */
export const BEATS = [
  [0, 120, "Sleep sound logger", "See and hear your", "night.", 1.15],
  [120, 255, "While you sleep", "Every snore, cough and sleep-talk, logged on your", "phone.", 0.86],
  [255, 390, "Me or partner", "Who snored?", "You vs partner.", 1.05],
  [390, 570, "Night landscape", "Your night as a", "mountain range.", 1.05],
  [570, 765, "Wrapped", "Your night,", "wrapped.", 1.15],
  [765, 900, "Private by design", "Nothing leaves your", "phone.", 1.05],
];
/** What the phone shows: [from, to, footage, first source frame, rate]. */
const CLIPS = [
  [0, 255, "tour", 0, 1],
  [255, 390, "clips", 48, 1.6],
  [390, 570, "landscape", 20, 1.4],
  [570, 765, "wrapped", 32, 2.2],
  [765, 905, "trends", 0, 2.05],
];
export const HERO_FRAMES = 1000;
const END = 900; // the wordmark takes over

export function Hero({ vertical = false }) {
  const f = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const enter = spring({ frame: f - 2, fps, config: { damping: 22, stiffness: 70 } });
  const leave = interpolate(f, [END - 8, END + 16], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const phoneW = vertical ? 640 : 470;
  const sway = Math.sin((f / HERO_FRAMES) * Math.PI * 4);
  const phone = (
    <div
      style={{
        position: "absolute",
        ...(vertical ? { left: (width - phoneW) / 2, top: 560 } : { left: 1380 - phoneW / 2, top: 49 }),
        opacity: enter * (1 - leave),
        transform:
          `perspective(2400px) translateY(${(1 - enter) * 90 + sway * 6 + leave * 30}px) ` +
          `rotateY(${vertical ? 0 : -7 + sway * 3}deg) rotateX(${vertical ? 2 : 3}deg) scale(${1 - leave * 0.05})`,
        filter: `blur(${leave * 6}px)`,
      }}
    >
      <Phone width={phoneW}>
        {CLIPS.map(([from, to, name, src, rate]) => (
          <Sequence key={name} from={from === 0 ? 0 : from - X} durationInFrames={to - from + (from === 0 ? 0 : X)} layout="none">
            <Fade first={from === 0}>
              <Footage name={name} from={Math.max(0, src - (from === 0 ? 0 : X * rate))} rate={rate} />
            </Fade>
          </Sequence>
        ))}
      </Phone>
    </div>
  );
  const scale = height / 1080;
  return (
    <AbsoluteFill>
      <Backdrop glow={vertical ? [0.5, 0.62] : [0.72, 0.5]} />
      {phone}
      {BEATS.map(([from, to, kicker, text, accent, size]) => (
        <Sequence key={from} from={from} durationInFrames={to - from} layout="none">
          <div
            style={{
              position: "absolute",
              ...(vertical
                ? { left: 80, right: 80, top: 150, height: 380, display: "flex", alignItems: "flex-end" }
                : { left: 150, width: 800, top: 0, bottom: 0, display: "flex", alignItems: "center" }),
            }}
          >
            <Kinetic kicker={kicker} text={text} accent={accent} dur={to - from}
              size={(vertical ? 86 : 92) * size * (vertical ? 1 : scale)} width={vertical ? 920 : 800} />
          </div>
        </Sequence>
      ))}
      <Sequence from={END + 4} durationInFrames={HERO_FRAMES - END - 4} layout="none">
        <AbsoluteFill style={{ alignItems: "center", justifyContent: "center" }}>
          <Wordmark size={vertical ? 150 : 170} dur={HERO_FRAMES - END - 4} />
        </AbsoluteFill>
      </Sequence>
    </AbsoluteFill>
  );
}

function Fade({ children, first }) {
  const f = useCurrentFrame();
  const o = first ? 1 : interpolate(f, [0, X], [0, 1], { extrapolateRight: "clamp" });
  return <AbsoluteFill style={{ opacity: o, transform: `scale(${1.03 - 0.03 * o})` }}>{children}</AbsoluteFill>;
}

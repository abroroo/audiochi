/**
 * A generic phone: a dark rounded slab with a thin bezel and two side keys. Not modelled on
 * any real product. Children fill the 390×844 screen (scaled to `width`).
 */
import { C } from "./theme";

export const SCREEN = { w: 390, h: 844 };

/** @param {{ width: number, children: any, style?: any }} props width = outer width in px */
export function Phone({ width, children, style }) {
  const bezel = Math.round(width * 0.032);
  const sw = width - bezel * 2;
  const sh = (sw * SCREEN.h) / SCREEN.w;
  const r = width * 0.13;
  return (
    <div style={{ position: "relative", width, height: sh + bezel * 2, ...style }}>
      {/* side keys */}
      {[
        [-0.012, 0.2, 0.07],
        [-0.012, 0.29, 0.07],
        [1.0, 0.24, 0.11],
      ].map(([x, y, h], i) => (
        <div
          key={i}
          style={{
            position: "absolute",
            left: x * width - (x < 0 ? 0 : width * 0.0),
            top: y * (sh + bezel * 2),
            width: width * 0.014,
            height: h * (sh + bezel * 2),
            borderRadius: width * 0.01,
            background: "linear-gradient(90deg,#2a2833,#15141b)",
          }}
        />
      ))}
      <div
        style={{
          position: "absolute",
          inset: 0,
          borderRadius: r,
          background: "linear-gradient(145deg,#26242d 0%,#121117 40%,#0b0a0f 100%)",
          boxShadow:
            "0 0 0 1.5px rgba(255,255,255,0.10) inset, 0 40px 120px rgba(0,0,0,0.65), 0 0 160px rgba(251,146,60,0.10)",
        }}
      />
      <div
        style={{
          position: "absolute",
          left: bezel,
          top: bezel,
          width: sw,
          height: sh,
          borderRadius: r - bezel,
          overflow: "hidden",
          background: C.bg,
        }}
      >
        <div style={{ width: SCREEN.w, height: SCREEN.h, transform: `scale(${sw / SCREEN.w})`, transformOrigin: "0 0" }}>
          {children}
        </div>
        {/* a faint glass sheen */}
        <div
          style={{
            position: "absolute",
            inset: 0,
            background: "linear-gradient(115deg,rgba(255,255,255,0.06) 0%,rgba(255,255,255,0) 32%)",
            pointerEvents: "none",
          }}
        />
      </div>
    </div>
  );
}

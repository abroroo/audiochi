"use client";
/** Snore minutes per hour, stacked by loudness band (08 "Hourly bars"). */

const W = 300;
const H = 110;
const AXIS = 14;

/** @param {{ bars: any[], max: number, summaryId: string }} props */
export default function HourBars({ bars, max, summaryId }) {
  const slot = W / Math.max(1, bars.length);
  const bw = Math.max(4, slot * 0.6);
  const y = (min) => ((H - AXIS) * min) / max;
  return (
    <figure className="m-0">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="block w-full"
        role="img"
        aria-label="Snoring minutes per hour"
        aria-describedby={summaryId}
      >
        <text x="0" y="8" fontSize="8" fill="rgba(255,255,255,0.45)" fontFamily="monospace">
          {max} min
        </text>
        <line x1="0" x2={W} y1={H - AXIS} y2={H - AXIS} stroke="rgba(255,255,255,0.15)" />
        {bars.map((b, i) => {
          let top = H - AXIS;
          const cx = i * slot + (slot - bw) / 2;
          return (
            <g key={b.key}>
              {b.bands.map((band) => {
                const h = y(band.min);
                top -= h;
                return h > 0 ? (
                  <rect key={band.key} x={cx} y={top} width={bw} height={h} fill={band.color} />
                ) : null;
              })}
              {(bars.length <= 8 || i % 2 === 0) && (
                <text
                  x={cx + bw / 2}
                  y={H - 3}
                  fontSize="8"
                  textAnchor="middle"
                  fill="rgba(255,255,255,0.5)"
                  fontFamily="monospace"
                >
                  {b.label.slice(0, 2)}
                </text>
              )}
            </g>
          );
        })}
      </svg>
      <figcaption className="mt-1 text-[11px] text-white/55">
        Bars: counted snoring per hour, darker = louder (quiet, light, loud, very loud).
      </figcaption>
    </figure>
  );
}

"use client";
// Horizontal bar across the night: green where audio flowed, amber where a gap was logged,
// with hour ticks underneath.
import { formatClock } from "@/sleep/spike/format";

const W = 1000;
const H = 36;

/** @param {{ report: ReturnType<typeof import("@/sleep/spike/report").buildReport> }} props */
export default function CoverageTimeline({ report }) {
  const { start, end, segments } = report;
  const span = Math.max(1, end - start);
  const x = (t) => ((t - start) / span) * W;
  const ticks = hourTicks(start, end);

  return (
    <figure>
      <figcaption className="mb-2 text-sm text-neutral-400">Coverage</figcaption>
      <svg viewBox={`0 0 ${W} ${H + 18}`} className="w-full" data-testid="timeline">
        <rect x="0" y="0" width={W} height={H} fill="#111" />
        {segments.map((s) => (
          <rect
            key={s.start}
            x={x(s.start)}
            y="0"
            width={Math.max(1, x(s.end) - x(s.start))}
            height={H}
            fill={s.ok ? "#10b981" : "#f59e0b"}
            opacity={s.ok ? 0.7 : 0.9}
          >
            <title>{`${formatClock(s.start)}–${formatClock(s.end)} ${s.ok ? "ok" : s.cause}`}
            </title>
          </rect>
        ))}
        {ticks.map((t) => (
          <g key={t}>
            <line x1={x(t)} x2={x(t)} y1={H} y2={H + 4} stroke="#555" />
            <text x={x(t)} y={H + 16} fontSize="12" fill="#777" textAnchor="middle">
              {formatClock(t)}
            </text>
          </g>
        ))}
      </svg>
    </figure>
  );
}

/** @param {number} start @param {number} end @returns {number[]} whole local hours, ≤ 12 */
function hourTicks(start, end) {
  const first = new Date(start);
  first.setMinutes(0, 0, 0);
  const hours = (end - start) / 3600_000;
  const step = Math.max(1, Math.ceil(hours / 12)) * 3600_000;
  const out = [];
  for (let t = first.getTime() + 3600_000; t < end; t += step) out.push(t);
  return out;
}

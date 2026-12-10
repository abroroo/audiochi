"use client";
// Battery level over the night from the 30 s samples. Charging points are green, discharging
// red, so "plugged in but still draining" stands out.
import { formatClock } from "@/sleep/spike/format";

const W = 1000;
const H = 160;

/** @param {{ report: ReturnType<typeof import("@/sleep/spike/report").buildReport> }} props */
export default function BatteryChart({ report }) {
  const { battery, start, end } = report;
  if (battery.length === 0) {
    return (
      <p className="text-sm text-neutral-500">
        Battery: not available in this browser (Safari has no Battery Status API).
      </p>
    );
  }
  const span = Math.max(1, end - start);
  const x = (t) => ((t - start) / span) * W;
  const y = (level) => H - 4 - level * (H - 8); // 4px inset keeps 0% and 100% visible
  const path = battery.map((p, i) => `${i ? "L" : "M"}${x(p.t).toFixed(1)},${y(p.level)}`).join("");
  const first = battery[0];
  const last = battery[battery.length - 1];

  return (
    <figure>
      <figcaption className="mb-2 text-sm text-neutral-400">
        Battery {Math.round(first.level * 100)}% → {Math.round(last.level * 100)}%
        {" · "}charging {pctCharging(battery)}% of samples
      </figcaption>
      <svg viewBox={`0 0 ${W} ${H + 18}`} className="w-full" data-testid="battery">
        <rect x="0" y="0" width={W} height={H} fill="#0b0b0b" />
        {[0.25, 0.5, 0.75].map((l) => (
          <line key={l} x1="0" x2={W} y1={y(l)} y2={y(l)} stroke="#222" />
        ))}
        <path d={path} fill="none" stroke="#a5b4fc" strokeWidth="2" />
        {battery.map((p) => (
          <circle key={p.t} cx={x(p.t)} cy={y(p.level)} r="2.5"
            fill={p.charging ? "#10b981" : "#ef4444"} />
        ))}
        <text x="0" y={H + 14} fontSize="12" fill="#777">{formatClock(start)}</text>
        <text x={W} y={H + 14} fontSize="12" fill="#777" textAnchor="end">{formatClock(end)}</text>
      </svg>
    </figure>
  );
}

/** @param {Array<{ charging: boolean }>} points */
function pctCharging(points) {
  return Math.round((100 * points.filter((p) => p.charging).length) / points.length);
}

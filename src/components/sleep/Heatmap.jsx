"use client";
/**
 * Hour-of-night heatmap (07 "Trends", 08): rows are days (newest at the bottom), columns the
 * hours from 21:00. Darker orange = more snoring per listened hour on a fixed scale; hatched =
 * the phone was not listening; an empty row = no recording that day.
 */
import { useId } from "react";

const W = 320;
const LABEL = 38;
const HEAD = 12;

/** @param {{ h: any }} props  h = heatmapView() */
export default function Heatmap({ h }) {
  const id = useId().replace(/:/g, "");
  const cols = h.hours.length;
  const cw = (W - LABEL) / cols;
  const rh = Math.max(4, Math.min(12, 300 / Math.max(1, h.rows.length)));
  const H = HEAD + rh * h.rows.length + 2;
  return (
    <section aria-labelledby={`${id}h`} className="flex flex-col gap-2">
      <h2 id={`${id}h`} className="panel-label">
        Hour of the night
      </h2>
      <p id={`${id}s`} className="text-sm text-white/80">
        {h.summary}
      </p>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="block w-full"
        role="img"
        aria-label="Snoring by hour of the night"
        aria-describedby={`${id}s`}
      >
        <defs>
          <pattern
            id={`${id}x`}
            width="4"
            height="4"
            patternUnits="userSpaceOnUse"
            patternTransform="rotate(45)"
          >
            <line x1="0" y1="0" x2="0" y2="4" stroke="rgba(255,255,255,0.28)" strokeWidth="1" />
          </pattern>
        </defs>
        {h.hours.map((c, i) =>
          c.label ? (
            <text
              key={c.key}
              x={LABEL + i * cw}
              y="8"
              fontSize="8"
              fill="rgba(255,255,255,0.5)"
              fontFamily="monospace"
            >
              {c.label}
            </text>
          ) : null,
        )}
        {h.rows.map((r, j) => {
          const y = HEAD + j * rh;
          return (
            <g key={r.key}>
              {r.label && (
                <text
                  x="0"
                  y={y + Math.min(rh, 8)}
                  fontSize="8"
                  fill="rgba(255,255,255,0.5)"
                  fontFamily="monospace"
                >
                  {r.label}
                </text>
              )}
              {r.cells.map((c, i) => (
                <rect
                  key={c.key}
                  x={LABEL + i * cw + 0.5}
                  y={y + 0.5}
                  width={cw - 1}
                  height={rh - 1}
                  fill={c.hatched ? `url(#${id}x)` : `rgba(251,146,60,${c.alpha})`}
                />
              ))}
            </g>
          );
        })}
      </svg>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-white/55">
        <span className="inline-flex items-center gap-1">
          {h.legend.map((l) => (
            <span key={l.key} className="inline-flex items-center gap-1">
              <span
                className="inline-block h-2.5 w-3.5"
                style={{ background: `rgba(251,146,60,${l.alpha})` }}
              />
              <span className="font-mono">{l.label}</span>
            </span>
          ))}
          <span>min per listened hour</span>
        </span>
        <span className="inline-flex items-center gap-1">
          <svg width="14" height="10" aria-hidden="true">
            <rect width="14" height="10" fill={`url(#${id}x)`} />
          </svg>
          not listening
        </span>
        <span>empty row: no recording</span>
      </div>
    </section>
  );
}

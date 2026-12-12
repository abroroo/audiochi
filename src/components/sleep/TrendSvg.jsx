"use client";
/** The trend chart's SVG (geometry from view/trendChart.js) and its legend. */
import TrendLegend from "./TrendLegend";

const DIM = "rgba(255,255,255,0.5)";

/** @param {{ c: any, summaryId: string, changes: boolean }} props  c = trendChart() */
export default function TrendSvg({ c, summaryId, changes }) {
  const p = c.plot;
  return (
    <figure className="m-0">
      <svg
        viewBox={`0 0 ${c.W} ${c.H}`}
        className="block w-full"
        role="img"
        aria-label={`Chart, ${c.unit}`}
        aria-describedby={summaryId}
      >
        {c.yTicks.map((y) => (
          <g key={y.label + y.y}>
            <line x1={p.left} x2={p.right} y1={y.y} y2={y.y} stroke="rgba(255,255,255,0.08)" />
            <text
              x={p.left - 4}
              y={y.y + 3}
              fontSize="8"
              textAnchor="end"
              fill={DIM}
              fontFamily="monospace"
            >
              {y.label}
            </text>
          </g>
        ))}
        <line
          x1={p.left}
          x2={p.right}
          y1={p.bottom}
          y2={p.bottom}
          stroke="rgba(255,255,255,0.25)"
        />
        {c.changes.map((x) => (
          <line
            key={x.key}
            x1={x.x}
            x2={x.x}
            y1={p.top}
            y2={p.bottom}
            stroke="rgba(255,255,255,0.4)"
            strokeDasharray="3 3"
          />
        ))}
        {c.paths.map((s) => (
          <g key={s.key}>
            <path d={s.band} fill="rgba(251,146,60,0.18)" />
            <path d={s.line} fill="none" stroke="#fb923c" strokeWidth="1.6" />
          </g>
        ))}
        {c.points.map((d) =>
          d.hollow ? (
            <circle
              key={d.key}
              cx={d.cx}
              cy={d.cy}
              r="2.6"
              fill="none"
              stroke="rgba(255,255,255,0.7)"
            />
          ) : (
            <circle key={d.key} cx={d.cx} cy={d.cy} r="2.6" fill="rgba(255,255,255,0.85)" />
          ),
        )}
        {c.strip.map((d) =>
          d.state === "none" ? null : (
            <rect
              key={d.key}
              x={d.x - Math.max(0.6, c.slot / 2 - 0.6)}
              y={p.bottom + 4}
              width={Math.max(1.2, c.slot - 1.2)}
              height="3"
              fill={d.state === "counted" ? "rgba(255,255,255,0.55)" : "none"}
              stroke={d.state === "left" ? "rgba(255,255,255,0.55)" : "none"}
              strokeWidth="0.6"
            />
          ),
        )}
        {c.xTicks.map((x, i) => (
          <text
            key={x.label + i}
            x={x.x}
            y={c.H - 6}
            fontSize="8"
            fill={DIM}
            fontFamily="monospace"
            textAnchor={i === 0 ? "start" : i === 2 ? "end" : "middle"}
          >
            {x.label}
          </text>
        ))}
      </svg>
      <TrendLegend unit={c.unit} changes={changes} />
    </figure>
  );
}

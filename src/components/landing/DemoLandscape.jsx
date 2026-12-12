"use client";
/**
 * The landing page's live demo: a bundled demo night drawn by the sleep report's own Night
 * landscape renderer (src/sleep/platform/landscape.web.js, three.js). three loads with a dynamic
 * import only after first paint and once the box is near the screen; without WebGL the report's
 * 2D heatmap is drawn instead. The box keeps a fixed aspect ratio, so nothing shifts on load.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { landscapeGrid, landscapeReadout } from "../../sleep/view";
import { demoNight } from "./demoNight";

const HINT = "pointer-events-none absolute bottom-1.5 left-2 font-mono text-[10px] text-white/45";

const reducedMotion = () => !!window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;

/** Open on the loudest snore stretch (very loud, else loud), so the readout says something. */
function startRow(grid) {
  const pick = (band) => grid.rows.findIndex((r) => r.cls === "snore" && r.band === band);
  const r = [pick("very loud"), pick("loud")].find((i) => i >= 0);
  return r ?? Math.floor(grid.rows.length / 2);
}

export default function DemoLandscape() {
  const grid = useMemo(() => landscapeGrid(demoNight()), []);
  const containerRef = useRef(null);
  const canvasRef = useRef(null);
  const view = useRef(null);
  const [mode, setMode] = useState("idle"); // idle → loading → 3d | 2d
  const [row, setRow] = useState(() => startRow(grid));

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return undefined;
    let live = true;
    const start = () => {
      setMode("loading");
      import("../../sleep/platform/landscape.web")
        .then((mod) => {
          if (!live) return;
          const v = mod.createLandscapeView(el, grid, { reduced: reducedMotion(), onPick: setRow });
          view.current = v;
          setMode(v ? "3d" : "2d");
        })
        .catch(() => live && setMode("2d"));
    };
    const io = window.IntersectionObserver
      ? new IntersectionObserver(([e]) => e.isIntersecting && (io.disconnect(), start()), {
          rootMargin: "200px",
        })
      : null;
    if (io) io.observe(el);
    else start();
    return () => {
      live = false;
      io?.disconnect();
      view.current?.dispose();
      view.current = null;
    };
  }, [grid]);

  useEffect(() => {
    if (mode === "3d") view.current?.setCursor(row);
    const c = canvasRef.current;
    if (mode !== "2d" || !c) return;
    const dpr = window.devicePixelRatio || 1;
    c.width = c.clientWidth * dpr;
    c.height = c.clientHeight * dpr;
    import("../../sleep/platform/heatmap.web")
      .then(({ drawHeatmap }) =>
        drawHeatmap(c.getContext("2d"), grid, { width: c.width, height: c.height, cursor: row }),
      )
      .catch(() => {}); // no canvas: the box stays dark, the readout still works
  }, [mode, row, grid]);

  const readout = landscapeReadout(grid, row);
  return (
    <figure className="flex flex-col gap-2">
      <div
        className="relative aspect-[4/3] w-full overflow-hidden border border-[var(--line)] bg-[#07060c]"
        data-test="demo-landscape"
      >
        <div ref={containerRef} className="absolute inset-0" />
        {mode === "2d" && (
          <canvas
            ref={canvasRef}
            role="img"
            aria-label="Night heatmap: time left to right, bass at the bottom"
            className="absolute inset-0 h-full w-full"
          />
        )}
        {(mode === "idle" || mode === "loading") && (
          <div className="absolute inset-0 animate-pulse bg-white/[0.03]" aria-hidden="true" />
        )}
        <span className={HINT}>
          {mode === "2d" ? "bass ↓ · time →" : "bass ← → treble · time ↗"}
        </span>
        <span className="pointer-events-none absolute right-2 top-1.5 font-mono text-[10px] uppercase tracking-[0.12em] text-white/45">
          demo night
        </span>
      </div>
      <label className="flex items-center gap-2 font-mono text-[11px] text-white/55">
        {grid.from}
        <input
          type="range"
          aria-label="Time of night"
          min="0"
          max={grid.rows.length - 1}
          step="1"
          value={row}
          onChange={(e) => setRow(Number(e.target.value))}
          className="min-h-[44px] min-w-0 flex-1 accent-[#fb923c]"
        />
        {grid.to}
      </label>
      <figcaption className="flex min-h-[36px] items-center gap-2">
        <span aria-live="polite" className="min-w-0 flex-1 text-sm text-white/80" data-test="demo-readout">
          {readout}
        </span>
        {mode === "3d" && (
          <button type="button" className="btn btn--small" onClick={() => view.current?.resetView()}>
            Reset view
          </button>
        )}
      </figcaption>
      <p className="text-xs text-white/45">
        Drag to turn, slide to scrub. Each ridge is one minute of the night; snoring lifts the
        bass.
      </p>
    </figure>
  );
}

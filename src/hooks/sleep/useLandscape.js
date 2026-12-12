"use client";
/**
 * Night landscape on the report (07 "Night landscape", D38): the pure grid, three.js loaded
 * only once the section comes near the screen, a 2D heatmap without WebGL, the scrubber row
 * and its readout. Tapping a ridge picks its row; the renderer is disposed on unmount.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { landscapeGrid, landscapeReadout, rowAt } from "../../sleep/view";

const reducedMotion = () => !!window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;

/** @param {{ night: any, platform: any }} o night = engine.reports.night() */
export default function useLandscape({ night, platform }) {
  const containerRef = useRef(null);
  const canvasRef = useRef(null);
  const view = useRef(null);
  const [mode, setMode] = useState("idle"); // idle → loading → 3d | 2d
  const [row, setRow] = useState(null);
  const grid = useMemo(() => (night?.minutes?.length ? landscapeGrid(night) : null), [night]);

  useEffect(() => {
    const el = containerRef.current;
    if (!grid || !platform || !el) return undefined;
    let live = true;
    const start = () => {
      setMode("loading");
      platform
        .landscape()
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
      setMode("idle");
    };
  }, [grid, platform]);

  useEffect(() => {
    if (mode === "3d") view.current?.setCursor(row);
    const c = canvasRef.current;
    if (mode !== "2d" || !c || !grid) return;
    c.width = c.clientWidth * (window.devicePixelRatio || 1);
    c.height = c.clientHeight * (window.devicePixelRatio || 1);
    const size = { width: c.width, height: c.height, cursor: row };
    platform.drawHeatmap(c.getContext("2d"), grid, size);
  }, [mode, row, grid, platform]);

  const row0 = row ?? null;
  return {
    grid,
    containerRef,
    canvasRef,
    mode,
    row: row0,
    readout: grid && row0 !== null ? landscapeReadout(grid, row0) : null,
    clipId: grid && row0 !== null ? grid.rows[row0].clipId : null,
    setRow,
    scrub: useCallback((f) => grid && setRow(rowAt(grid, f)), [grid]),
    reset: () => view.current?.resetView(),
  };
}

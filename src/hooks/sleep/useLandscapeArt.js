"use client";
/**
 * The wrapped story's "mountain range" frames (D38): three.js loads only here, renders the
 * night landscape offscreen with a slow camera sweep, and falls back to the 2D heatmap
 * without WebGL. Returns `(slideIndex, t) => canvas` or null while loading. Disposed with
 * the story.
 */
import { useEffect, useState } from "react";
import { slideLayout, STORY } from "../../sleep/view";

const reducedMotion = () =>
  typeof window !== "undefined" &&
  !!window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;

/** @param {any} engine @param {any|null} grid landscapeGrid() of the night, or null */
export default function useLandscapeArt(engine, grid) {
  const [art, setArt] = useState(null);
  useEffect(() => {
    if (!engine || !grid) return undefined;
    const probe = { big: "", eyebrow: "", lines: [], theme: {}, landscape: true };
    const box = slideLayout(probe, STORY).art;
    const size = { width: box.w, height: box.h };
    const flat = () => {
      const canvas = engine.platform.heatmapCanvas(grid, size);
      return () => canvas;
    };
    let live = true;
    let still = null;
    engine.platform
      .landscape()
      .then((mod) => {
        if (!live) return;
        still = mod.createLandscapeStill(grid, { ...size, reduced: reducedMotion() });
        setArt(() => (still ? (_i, t) => still.renderAt(t) : flat()));
      })
      .catch(() => live && setArt(() => flat()));
    return () => {
      live = false;
      still?.dispose();
      setArt(null);
    };
  }, [engine, grid]);
  return art;
}

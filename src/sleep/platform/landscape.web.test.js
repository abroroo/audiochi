/** @jest-environment jsdom */
import * as THREE from "three";
import { buildTerrain, ember, place, rowOfFace, SIZE } from "./landscapeScene.web";
import { drawHeatmap, heatmapCanvas } from "./heatmap.web";

const grid = () => {
  const rows = [
    { gap: false, color: null },
    { gap: false, color: "#fb923c" },
    { gap: true, color: null },
    { gap: false, color: null },
  ];
  const cols = 4;
  const heights = Float32Array.from({ length: rows.length * cols }, (_, i) => (i % cols) / 3);
  return { rows, cols, heights };
};

describe("landscape terrain (D38)", () => {
  it("two draw calls: one merged fill mesh and one set of ridge lines", () => {
    const g = grid();
    const t = buildTerrain(THREE, g);
    const [fill, lines] = t.group.children;
    expect(fill.geometry.attributes.position.count).toBe(4 * 4 * 2);
    expect(fill.geometry.index.count).toBe(4 * 3 * 6);
    // 3 live rows × 3 segments + the gap row dashed (every other segment: 2)
    expect(lines.geometry.attributes.position.count).toBe((3 * 3 + 2) * 2);
    t.dispose();
  });

  it("gap rows lie flat; event rows take their class colour; time runs away from the camera", () => {
    const g = grid();
    const pos = buildTerrain(THREE, g).fill.geometry.attributes.position;
    const topY = (r, c) => pos.getY((r * g.cols + c) * 2);
    expect(topY(2, 3)).toBeCloseTo(0.02);
    expect(topY(0, 3)).toBeCloseTo(0.02 + SIZE.height);
    expect(place(g, 0, 0).z).toBeGreaterThan(place(g, 3, 0).z);
    expect(place(g, 0, 0).x).toBeLessThan(place(g, 0, 3).x);
    const col = buildTerrain(THREE, g).group.children[1].geometry.attributes.color;
    expect([col.getX(6), col.getY(6), col.getZ(6)].map((v) => Math.round(v * 255))).toEqual([
      251, 146, 60,
    ]);
    expect(rowOfFace(g, 0)).toBe(0);
    expect(rowOfFace(g, 6)).toBe(1);
    expect(ember(0)[2]).toBeGreaterThan(ember(0)[0]); // low = violet
    expect(ember(1)[0]).toBe(1); // high = gold
  });
});

describe("2D heatmap fallback", () => {
  it("draws every live cell, hatches gaps, ticks events and the cursor", () => {
    const ctx = document.createElement("canvas").getContext("2d");
    drawHeatmap(ctx, grid(), { width: 400, height: 200, cursor: 1 });
    const rects = ctx.__getEvents().filter((e) => e.type === "fillRect");
    expect(rects.length).toBeGreaterThanOrEqual(1 + 3 * 4 + 1 + 1 + 1);
    const c = heatmapCanvas(grid(), { width: 100, height: 50 });
    expect([c.width, c.height]).toEqual([100, 50]);
  });
});

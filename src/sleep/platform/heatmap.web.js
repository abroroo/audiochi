/**
 * 2D fallback of the night landscape (D38) when WebGL is missing: the same grid as a flat
 * heatmap. Time runs left to right, bass at the bottom; event rows get a class-coloured tick
 * underneath, gaps are hatched, the cursor is a bright line.
 */
import { ember } from "./landscapeScene.web";

const css = (rgb, a = 1) => `rgba(${rgb.map((v) => Math.round(v * 255)).join(",")},${a})`;

/**
 * @param {CanvasRenderingContext2D} ctx
 * @param {any} grid landscapeGrid()
 * @param {{ width: number, height: number, cursor?: number|null }} o
 */
export function drawHeatmap(ctx, grid, { width, height, cursor = null }) {
  const { rows, cols, heights } = grid;
  const strip = 8;
  const h = height - strip - 2;
  const cw = width / rows.length;
  const ch = h / cols;
  ctx.fillStyle = "#07060c";
  ctx.fillRect(0, 0, width, height);
  rows.forEach((row, r) => {
    const x = r * cw;
    if (row.gap) {
      ctx.fillStyle = "rgba(255,255,255,0.06)";
      ctx.fillRect(x, 0, Math.ceil(cw), h);
      if (r % 3 === 0) {
        ctx.fillStyle = "rgba(255,255,255,0.18)";
        ctx.fillRect(x, 0, Math.max(1, cw / 2), h);
      }
      return;
    }
    for (let c = 0; c < cols; c++) {
      const v = heights[r * cols + c];
      ctx.fillStyle = css(ember(v), 0.25 + 0.75 * v);
      ctx.fillRect(x, h - (c + 1) * ch, Math.ceil(cw), Math.ceil(ch));
    }
    if (row.color) {
      ctx.fillStyle = row.color;
      ctx.fillRect(x, h + 2, Math.ceil(cw), strip);
    }
  });
  if (cursor !== null && rows[cursor]) {
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(cursor * cw + cw / 2 - 1, 0, 2, height);
  }
}

/** The heatmap on its own canvas (the wrapped slide's art without WebGL). */
export function heatmapCanvas(grid, { width, height, g = globalThis }) {
  const canvas = g.document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  drawHeatmap(canvas.getContext("2d"), grid, { width, height });
  return canvas;
}

/**
 * Draws one frame of a wrapped slide (D36) from its pure layout (view/wrappedLayout.js): the
 * theme background, story progress segments, words that rise in gently one after another
 * (none of it with reduced motion), and the clip's waveform filling as it plays.
 */
import { drawText, drawWave } from "./cardDraw.web";

const ease = (x) => 1 - (1 - x) ** 3;

function drawSegments(ctx, L, seg) {
  const { x, y, w, h, gap } = L.segments;
  const each = (w - gap * (seg.count - 1)) / seg.count;
  for (let i = 0; i < seg.count; i++) {
    const done = i < seg.index ? 1 : i === seg.index ? seg.progress : 0;
    const left = x + i * (each + gap);
    ctx.fillStyle = "rgba(255,255,255,0.25)";
    ctx.fillRect(left, y, each, h);
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(left, y, each * Math.min(1, Math.max(0, done)), h);
  }
}

/**
 * @param {CanvasRenderingContext2D} ctx
 * @param {any} L slideLayout()
 * @param {{ t: number, clipP?: number, peaks?: number[]|null, reduced?: boolean,
 *   seg?: { index: number, count: number, progress: number }, art?: any }} f
 *   t = seconds into the slide, clipP = clip play progress 0..1, art = a canvas drawn in
 *   L.art (the night landscape, D38)
 */
export function drawSlide(ctx, L, { t, clipP = 0, peaks = null, reduced = false, seg, art }) {
  ctx.globalAlpha = 1;
  ctx.fillStyle = L.bg;
  ctx.fillRect(0, 0, L.width, L.height);
  const [gx, gy] = [L.width * 0.85, L.height * 0.2];
  const glow = ctx.createRadialGradient(gx, gy, 0, gx, gy, L.width * 1.1);
  glow.addColorStop(0, `${L.accent}55`);
  glow.addColorStop(1, `${L.accent}00`);
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, L.width, L.height);
  if (L.art && art) {
    ctx.save();
    ctx.globalAlpha = reduced ? 1 : ease(Math.min(1, Math.max(0, t / 0.8)));
    ctx.drawImage(art, L.art.x, L.art.y, L.art.w, L.art.h);
    ctx.restore();
  }
  if (seg) drawSegments(ctx, L, seg);
  for (const item of L.texts) {
    const k = reduced ? 1 : ease(Math.min(1, Math.max(0, (t - item.delay) / 0.6)));
    if (k <= 0) continue;
    ctx.save();
    ctx.globalAlpha = k;
    drawText(ctx, { ...item, y: item.y + (1 - k) * 28 });
    ctx.restore();
  }
  if (L.wave && peaks) {
    const k = reduced ? 1 : ease(Math.min(1, Math.max(0, (t - 0.5) / 0.6)));
    ctx.save();
    ctx.globalAlpha = k;
    drawWave(ctx, L, peaks, clipP);
    ctx.restore();
  }
}

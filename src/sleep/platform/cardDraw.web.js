/**
 * Draws one frame of the "Caught you" card (D32) on a 2D canvas context from the pure layout
 * (view/shareCard.js): texts, a blinking rec dot, the clip's real waveform filling up as it
 * plays, and a timer. `p` is play progress 0..1, `t` seconds since the start.
 */

const easeOutBack = (x) => {
  const c = 1.70158;
  return 1 + (c + 1) * (x - 1) ** 3 + c * (x - 1) ** 2;
};
const clock = (s) => `0:${String(Math.max(0, Math.floor(s))).padStart(2, "0")}`;

export function drawText(ctx, item, scale = 1) {
  ctx.save();
  ctx.translate(item.x, item.y);
  if (scale !== 1) ctx.scale(scale, scale);
  ctx.font = item.font;
  ctx.fillStyle = item.color;
  ctx.textAlign = item.align || "center";
  ctx.textBaseline = "middle";
  // pass maxWidth only when set: some canvases read an explicit undefined as NaN (no text)
  if (item.maxWidth) ctx.fillText(item.text, 0, 0, item.maxWidth);
  else ctx.fillText(item.text, 0, 0);
  ctx.restore();
}

export function drawWave(ctx, L, peaks, p) {
  const { x, y, w, h } = L.wave;
  const n = peaks.length;
  const step = w / n;
  const barW = Math.max(2, step * 0.62);
  const mid = y + h / 2;
  for (let i = 0; i < n; i++) {
    const bh = Math.max(6, peaks[i] * h);
    ctx.fillStyle = (i + 0.5) / n <= p ? L.accent : L.dim;
    ctx.fillRect(x + i * step + (step - barW) / 2, mid - bh / 2, barW, bh);
  }
  if (p > 0 && p < 1) {
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(x + p * w - 2, y - 10, 4, h + 20);
  }
}

function drawRec(ctx, L, t) {
  const on = Math.floor(t * 2) % 2 === 0;
  const y = Math.round(L.height * 0.05);
  ctx.save();
  ctx.font = L.timer.font;
  ctx.textBaseline = "middle";
  ctx.textAlign = "left";
  ctx.fillStyle = on ? "#ef4444" : "rgba(239,68,68,0.3)";
  ctx.beginPath();
  ctx.arc(L.wave.x + 10, y, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,0.7)";
  ctx.fillText("REC", L.wave.x + 32, y);
  ctx.restore();
}

/**
 * @param {CanvasRenderingContext2D} ctx
 * @param {any} L cardLayout()
 * @param {number[]} peaks 0..1 bars (L.wave.bars of them)
 * @param {number} p progress 0..1
 * @param {number} t seconds since the start (animations)
 * @param {number} [durationSec] clip length for the timer
 */
export function drawCard(ctx, L, peaks, p, t, durationSec = 0) {
  ctx.fillStyle = L.bg;
  ctx.fillRect(0, 0, L.width, L.height);
  const [gx, gy] = [L.width / 2, L.height * 0.3];
  const glow = ctx.createRadialGradient(gx, gy, 0, gx, gy, L.width);
  glow.addColorStop(0, "rgba(251,146,60,0.22)");
  glow.addColorStop(1, "rgba(251,146,60,0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, L.width, L.height);
  ctx.strokeStyle = "rgba(251,146,60,0.5)";
  ctx.lineWidth = 4;
  ctx.strokeRect(18, 18, L.width - 36, L.height - 36);
  drawRec(ctx, L, t);
  for (const item of L.texts) {
    const k = item.pop ? easeOutBack(Math.min(1, Math.max(0.01, t / 0.45))) : 1;
    drawText(ctx, item, k);
  }
  drawWave(ctx, L, peaks, p);
  if (durationSec > 0) {
    const { x, y, font, color } = L.timer;
    drawText(ctx, { x, y, font, color, text: `${clock(p * durationSec)} / ${clock(durationSec)}` });
  }
}

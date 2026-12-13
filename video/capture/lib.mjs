// Capture helpers: a seeded phone context and a frame-stepped recorder (see video/README.md).
import { createRequire } from "node:module";
import fs from "node:fs";
const require = createRequire(import.meta.url);
// playwright-core is not a dependency: point PLAYWRIGHT_CORE at any install of it
export const { chromium } = require(process.env.PLAYWRIGHT_CORE || "playwright-core");
export const BASE = process.env.BASE || "http://localhost:3160";
const CHROME = process.env.CHROME || "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const ARGS = ["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream", "--autoplay-policy=no-user-gesture-required",
  "--disable-audio-output", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist", "--hide-scrollbars"];
export const wait = (ms) => new Promise((r) => setTimeout(r, ms));
export const VP = { width: 390, height: 844 };
export const DSF = 2;
const INIT = `
  document.addEventListener("DOMContentLoaded", () => { const s = document.createElement("style");
    s.textContent = "nextjs-portal{display:none!important} ::-webkit-scrollbar{display:none} html{scrollbar-width:none}"; document.head.appendChild(s); });
  navigator.canShare = () => true;
  navigator.share = async (data) => { window.__shared = data; };
`;
export async function launch() {
  return chromium.launch({ executablePath: CHROME, args: ARGS });
}
/** A phone context with the 45-night fixture imported and clips seeded. */
export async function seeded(browser) {
  const ctx = await browser.newContext({ viewport: VP, deviceScaleFactor: DSF, isMobile: true, hasTouch: true,
    timezoneId: "Europe/Berlin", permissions: ["microphone"] });
  await ctx.addInitScript(INIT);
  await ctx.clock.install();
  const page = await ctx.newPage();
  page.on("pageerror", (e) => console.log("PAGE ERROR", e.message));
  page.on("console", (m) => m.type() === "error" && console.log("console.error", m.text().slice(0, 160)));
  await page.goto(`${BASE}/sleep/settings`);
  await page.getByText("Keep clips for").waitFor({ timeout: 20000 });
  await page.locator('input[aria-label="Import file"]').setInputFiles("fixture.json");
  await page.getByText(/Imported 45 nights/).waitFor({ timeout: 60000 });
  console.log("seeded clips", await page.evaluate(fs.readFileSync("seed.js", "utf8")));
  return { ctx, page };
}

/** Frame-by-frame recorder: the page clock is paused and stepped 1/30 s per frame. */
export class Rec {
  constructor(page, name) {
    this.page = page; this.name = name; this.n = 0; this.taps = []; this.marks = {};
    this.dir = `frames/${name}`;
    fs.rmSync(this.dir, { recursive: true, force: true });
    fs.mkdirSync(this.dir, { recursive: true });
  }
  async start() {
    const cdp = (this.cdp = await this.page.context().newCDPSession(this.page));
    await cdp.send("Animation.enable");
    await cdp.send("Animation.setPlaybackRate", { playbackRate: 0.2 });
    const now = await this.page.evaluate(() => Date.now());
    await this.page.clock.pauseAt(now + 50);
  }
  async frame() {
    await this.page.clock.runFor(1000 / 30);
    await this.page.screenshot({ path: `${this.dir}/${String(this.n).padStart(5, "0")}.jpg`, type: "jpeg", quality: 92 });
    this.n++;
  }
  async hold(frames) { for (let i = 0; i < frames; i++) await this.frame(); }
  mark(k) { this.marks[k] = this.n; }
  /** Smooth scroll (ease in-out) to y over `frames`. */
  async scrollTo(y, frames) {
    const y0 = await this.page.evaluate(() => window.scrollY);
    for (let i = 1; i <= frames; i++) {
      const t = i / frames, e = t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;
      await this.page.evaluate((v) => window.scrollTo(0, v), y0 + (y - y0) * e);
      await this.frame();
    }
  }
  async scrollToEl(locator, frames, offset = 80) {
    const y = await locator.evaluate((el, o) => el.getBoundingClientRect().top + window.scrollY - o, offset);
    const max = await this.page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight);
    await this.scrollTo(Math.max(0, Math.min(max, y)), frames);
  }
  /** Tap: show the finger for a few frames (drawn later by Remotion), then click. */
  async tap(locator, { lead = 8, after = 0 } = {}) {
    const b = await locator.boundingBox();
    const x = b.x + b.width / 2, y = b.y + b.height / 2;
    this.taps.push({ frame: this.n + lead, x: x / VP.width, y: y / VP.height });
    await this.hold(lead);
    await locator.click({ force: true, noWaitAfter: true });
    await this.hold(after);
  }
  async tapAt(x, y, { lead = 8, after = 0 } = {}) {
    this.taps.push({ frame: this.n + lead, x: x / VP.width, y: y / VP.height });
    await this.hold(lead);
    await this.page.mouse.click(x, y);
    await this.hold(after);
  }
  /** Hold frames until the locator is visible (max frames). */
  async until(locator, max = 150) {
    for (let i = 0; i < max; i++) {
      if (await locator.first().isVisible().catch(() => false)) return true;
      await this.frame();
    }
    console.log("!! timed out waiting in", this.name);
    return false;
  }
  /** Drag from (x0,y0) to (x1,y1) in CSS px over frames. */
  async drag(x0, y0, x1, y1, frames) {
    const m = this.page.mouse;
    this.taps.push({ frame: this.n, x: x0 / VP.width, y: y0 / VP.height, to: { x: x1 / VP.width, y: y1 / VP.height }, frames });
    await m.move(x0, y0); await m.down();
    for (let i = 1; i <= frames; i++) {
      const t = i / frames, e = t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2;
      await m.move(x0 + (x1 - x0) * e, y0 + (y1 - y0) * e);
      await this.frame();
    }
    await m.up();
  }
  /** Real time: unpause, grab frames as fast as possible for ms, write their timestamps. */
  async realtime(ms, until) {
    await this.page.clock.resume();
    const t0 = Date.now();
    this.rt = this.rt || [];
    while (Date.now() - t0 < ms && !(until && (await until()))) {
      const t = Date.now() - t0;
      await this.page.screenshot({ path: `${this.dir}/${String(this.n).padStart(5, "0")}.jpg`, type: "jpeg", quality: 92 });
      this.rt.push([this.n, t]); this.n++;
    }
    const now = await this.page.evaluate(() => Date.now());
    await this.page.clock.pauseAt(now + 50);
  }
  save() {
    fs.writeFileSync(`${this.dir}.json`, JSON.stringify({ name: this.name, frames: this.n, taps: this.taps, marks: this.marks, rt: this.rt || null }, null, 1));
    console.log(this.name, this.n, "frames", (this.n / 30).toFixed(1) + "s");
  }
}

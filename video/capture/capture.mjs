// Shoots the footage: run from video/capture against a production build (see video/README.md).
import { launch, seeded, BASE, wait, Rec, VP } from "./lib.mjs";
const want = process.argv.slice(2);
const on = (k) => !want.length || want.includes(k);
const browser = await launch();
const { page } = await seeded(browser);
const go = async (url, ready) => {
  await page.clock.resume();
  await page.goto(BASE + url);
  await ready.first().waitFor({ timeout: 30000 });
  await wait(1500);
};
const SCROLL0 = () => page.evaluate(() => window.scrollTo(0, 0));

if (on("tour")) {
  await go("/sleep", page.getByText("Open the report"));
  const r = new Rec(page, "tour");
  await r.start();
  await r.hold(36);
  await r.scrollTo(330, 36);
  await r.hold(30);
  await r.scrollTo(0, 24);
  await r.hold(6);
  await r.tap(page.getByText("Open the report"), { lead: 10 });
  r.mark("report");
  await r.until(page.getByText("Night of Sat 12 Dec"));
  await r.hold(40);
  await r.scrollToEl(page.getByText(/Mostly you/).first(), 36, 300);
  r.mark("who");
  await r.hold(40);
  await r.scrollToEl(page.locator("section[aria-labelledby='land-h']"), 40, 60);
  r.mark("landscape");
  await r.hold(45);
  r.save();
}

if (on("landscape")) {
  await go("/sleep/night?id=2026-12-12", page.getByText(/^night landscape$/i));
  const head = page.locator("section[aria-labelledby='land-h']");
  await head.scrollIntoViewIfNeeded();
  await page.locator("section[aria-labelledby='land-h'] canvas").first().waitFor({ timeout: 30000 });
  await wait(2500);
  const y = await head.evaluate((el) => el.getBoundingClientRect().top + window.scrollY - 60);
  await page.evaluate((v) => window.scrollTo(0, v), y);
  await wait(800);
  const r = new Rec(page, "landscape");
  await r.start();
  await r.hold(20);
  const box = await page.locator("section[aria-labelledby='land-h'] canvas").first().boundingBox();
  const cy = box.y + box.height * 0.55;
  await r.drag(box.x + box.width * 0.3, cy, box.x + box.width * 0.72, cy, 50);
  await r.hold(20);
  await r.drag(box.x + box.width * 0.72, cy, box.x + box.width * 0.4, cy, 40);
  await r.hold(16);
  const sl = await page.getByRole("slider", { name: "Time of night" }).boundingBox();
  const sy = sl.y + sl.height / 2, px = (f) => sl.x + 10 + (sl.width - 20) * f;
  await r.drag(px(0), sy, px(0.42), sy, 56);
  await r.hold(6);
  await r.drag(px(0.42), sy, px(0.205), sy, 30);
  await r.hold(40);
  r.save();
}

if (on("clips")) {
  await go("/sleep/night?id=2026-12-12", page.getByText(/^clips$/i));
  const head = page.getByText(/^clips$/i).first();
  const y = await head.evaluate((el) => el.getBoundingClientRect().top + window.scrollY - 20);
  await page.evaluate((v) => window.scrollTo(0, v), Math.max(0, y - 520));
  await wait(800);
  const r = new Rec(page, "clips");
  await r.start();
  await r.hold(15);
  await r.scrollTo(y, 30);
  await r.hold(15);
  // label an unlabelled clip as Partner
  const rows = page.locator("li").filter({ has: page.getByRole("button", { name: "Partner" }) });
  const free = rows.filter({ hasNot: page.getByText(/^Labelled:/) }).first();
  await r.tap(free.getByRole("button", { name: "Partner" }), { lead: 12, after: 30 });
  r.mark("share");
  const first = rows.first();
  await r.tap(first.getByRole("button", { name: "Share" }), { lead: 12, after: 4 });
  const ok = page.getByRole("button", { name: "They're OK with this" });
  if (await ok.isVisible().catch(() => false)) await r.tap(ok, { lead: 14 });
  await r.scrollToEl(page.getByRole("region", { name: "Share this clip" }), 24, 140);
  await r.realtime(30000, () => page.getByRole("button", { name: /^Share video|^Share card/ }).isVisible());
  r.mark("ready");
  await r.hold(45);
  r.save();
}

if (on("wrapped")) {
  await go("/sleep", page.getByRole("button", { name: "Your night, wrapped ▶" }));
  const r = new Rec(page, "wrapped");
  await r.start();
  await r.hold(10);
  await r.tap(page.getByRole("button", { name: "Your night, wrapped ▶" }), { lead: 10 });
  await r.until(page.locator("canvas"));
  r.mark("story");
  const n = Number((await page.locator("p.sr-only[aria-live]").textContent()).match(/of (\d+)/)[1]);
  console.log("slides", n);
  const slides = [];
  for (let i = 1; i < n; i++) {
    await r.hold(62);
    slides.push([r.n, (await page.locator("p.sr-only[aria-live]").textContent()).slice(0, 60)]);
    await r.tapAt(VP.width * 0.78, VP.height * 0.45, { lead: 6 });
  }
  await r.hold(70);
  r.marks.slides = slides;
  r.save();
}

if (on("trends")) {
  await go("/sleep/trends", page.getByText(/usual .* over \d+ nights/));
  await SCROLL0();
  const r = new Rec(page, "trends");
  await r.start();
  await r.hold(24);
  await r.tap(page.getByRole("radio", { name: "90 days" }), { lead: 10, after: 40 });
  await r.tap(page.getByRole("radio", { name: "30 days" }), { lead: 10, after: 30 });
  r.mark("heat");
  await r.scrollToEl(page.locator("#hour-h, h2").filter({ hasText: /hour of the night/i }).first(), 40, 70);
  await r.hold(50);
  r.mark("tags");
  await r.scrollToEl(page.locator("#fx-h"), 40, 70);
  await r.hold(60);
  r.save();
}
await browser.close();

// 45 nights (trends) with the two newest made rich: three snore episodes, coughs, talk,
// per-minute spectra (landscape) and Me/Partner labels on last night.
import fs from "node:fs";
const doc = JSON.parse(fs.readFileSync("fixture45.json", "utf8"));
const MIN = 60000, H = 60 * MIN;
const RICH = ["ses_t44", "ses_t43"];
const bands = ["quiet", "light", "loud", "veryLoud"];
for (const [k, id] of RICH.entries()) {
  const s = doc.sessions.find((x) => x.id === id);
  const start = s.start;
  doc.events = doc.events.filter((e) => e.sessionId !== id);
  doc.episodes = doc.episodes.filter((e) => e.sessionId !== id);
  doc.labels = doc.labels.filter((e) => e.sessionId !== id);
  const gaps = doc.gaps.filter((g) => g.sessionId === id);
  const inGap = (t) => gaps.some((g) => t >= g.start && t < g.end);
  let n = 0;
  const ev = (cls, at, sec, extra = {}) => !inGap(at) && at < s.end && doc.events.push({ id: `evt_${id}_${n++}`, sessionId: id,
    start: at, end: at + sec * 1000, cls, band: "light", episodeId: null, clipId: null, suppressed: false, meanP: 0.8, ...extra });
  const plan = k === 0 ? [[1.4, 48], [3.9, 42], [5.8, 30]] : [[2.0, 30], [5.1, 22]];
  for (const [from, len] of plan) {
    const s0 = start + from * H, epi = `epi_${id}_${from}`;
    doc.episodes.push({ id: epi, sessionId: id, start: s0, end: s0 + len * MIN, events: len, regular: true });
    for (let i = 0; i < len; i++) {
      const mid = Math.sin((Math.PI * i) / len);
      const b = Math.min(3, Math.floor(mid * 3.6 + ((i * 7) % 3) * 0.3));
      ev("snore", s0 + i * MIN, 20 + (i % 3) * 8, { episodeId: epi, band: bands[b] });
    }
  }
  for (const h of [0.6, 2.3, 2.31, 4.7, 6.4]) ev("cough", start + h * H, 1);
  ev("talk", start + 3.05 * H, 40); ev("talk", start + 6.9 * H, 15);
  for (const h of [0.2, 3.6, 7.1]) ev("other", start + h * H, 3);
  if (k === 0) {
    const sn = doc.events.filter((e) => e.sessionId === id && e.cls === "snore");
    // 27 labelled: 16 Me, 11 Partner, spread across episodes
    sn.filter((_, i) => i % 4 === 0).slice(0, 27).forEach((e, i) => doc.labels.push({ eventId: e.id, sessionId: id, cls: "snore",
      verdict: i % 5 === 1 || i % 5 === 3 ? "partner" : "me", relabel: null, embedding64: null, at: s.end }));
  }
}
// spectra for the rich nights (landscape fixture's recipe)
const byMinute = new Map();
for (const e of doc.events) {
  if (!RICH.includes(e.sessionId)) continue;
  for (let t = Math.floor(e.start / MIN) * MIN; t < e.end; t += MIN) {
    const key = `${e.sessionId}:${t}`;
    byMinute.set(key, [...(byMinute.get(key) || []), e]);
  }
}
let seed = 7;
const rnd = () => ((seed = (seed * 9301 + 49297) % 233280) / 233280);
const bump = (b, c, w, g) => g * Math.exp(-(((b - c) / w) ** 2));
const gain = { quiet: 0.6, light: 0.8, loud: 1, veryLoud: 1.25 };
for (const m of doc.minutes) {
  if (!RICH.includes(m.sessionId)) continue;
  const evs = byMinute.get(`${m.sessionId}:${m.t}`) || [];
  const cls = evs.map((e) => e.cls);
  const sg = Math.max(0, ...evs.filter((e) => e.cls === "snore").map((e) => gain[e.band]));
  const db = Array.from({ length: 32 }, (_, b) => {
    let v = -74 - b * 0.7 + (rnd() - 0.5) * 3 + bump(b, 3, 4, 4 + 3 * Math.sin(m.t / 3.6e6));
    if (sg) v += (bump(b, 4, 5, 26) + bump(b, 11, 3, 10)) * sg;
    if (cls.includes("cough")) v += bump(b, 16, 9, 22);
    if (cls.includes("talk")) v += bump(b, 12, 6, 18) + bump(b, 20, 4, 8);
    if (cls.includes("other")) v += bump(b, 24, 5, 14);
    return v;
  });
  m.spectrum = Buffer.from(Uint8Array.from(db, (x) => Math.round(Math.min(1, Math.max(0, (x + 100) / 100)) * 255))).toString("base64");
}
fs.writeFileSync("fixture.json", JSON.stringify(doc));
console.log("events", doc.events.length, "labels", doc.labels.length);

/**
 * Records-first home (07 "Home", D35): once a night exists and nothing is running, /sleep
 * leads with the person's sleep: a last-night hero, a strip of the last 7 nights (empty
 * nights marked), then the scoreboard and recent nights. First run keeps the start cards.
 */
import { median } from "../analytics/stats";
import { fmtDuration, fmtNight, fmtNum, fmtPct } from "./format";

const DAY = 86400000;
const DAYS = ["S", "M", "T", "W", "T", "F", "S"];

const utc = (nightOf) => {
  const [y, m, d] = String(nightOf).split("-").map(Number);
  return Date.UTC(y, m - 1, d);
};

/** "2026-12-10" moved by whole days (calendar maths in UTC, no zone involved). */
export function shiftNight(nightOf, days) {
  return new Date(utc(nightOf) + days * DAY).toISOString().slice(0, 10);
}

const LABELS = { empty: "no recording", short: "too short" };

/**
 * @param {any} vm homeView()
 * @param {any[]|null} nights nightCards(), null while loading
 * @returns {"loading"|"night"|"records"|"first"}
 */
export function homeLayout(vm, nights) {
  if (vm.screen !== "home") return vm.screen;
  if (nights === null) return "loading";
  return nights.length ? "records" : "first";
}

const snoreOf = (s) => (s && !s.short ? s.snoreMinutesPerHour : null);

/**
 * Bars of snore min/h for the `days` nights ending at the later of `endNightOf` (last night,
 * on the device) and the newest recorded night. Nights without a recording are "empty".
 * @param {any[]} recent engine.reports.recent()
 * @param {{ endNightOf: string, days?: number }} opts
 */
export function nightStrip(recent, { endNightOf, days = 7 }) {
  const byNight = new Map(recent.map((n) => [n.nightOf, n]));
  const end = recent.reduce((a, n) => (n.nightOf > a ? n.nightOf : a), endNightOf);
  const bars = [];
  for (let i = days - 1; i >= 0; i--) {
    const nightOf = shiftNight(end, -i);
    const n = byNight.get(nightOf);
    const value = snoreOf(n?.summary);
    const state = !n ? "empty" : n.summary?.short ? "short" : "ok";
    const what = LABELS[state] || `${fmtNum(value, 1)} min/h`;
    bars.push({
      nightOf,
      state,
      value,
      day: DAYS[new Date(utc(nightOf)).getUTCDay()],
      href: n ? `/sleep/night?id=${nightOf}` : null,
      label: `${fmtNight(nightOf)}: ${what}`,
    });
  }
  const values = bars.map((b) => b.value).filter((v) => v !== null);
  const max = Math.max(1, ...values);
  for (const b of bars) {
    b.pct = b.value === null ? 0 : Math.max(4, Math.round((b.value / max) * 100));
  }
  const recorded = bars.filter((b) => b.state !== "empty").length;
  const usual = values.length >= 3 ? fmtNum(median(values), 1) : null;
  return {
    bars,
    title: `Last ${days} nights`,
    note: `${recorded} of ${days} nights recorded${usual ? ` · usual ${usual} min/h` : ""}`,
  };
}

/**
 * The last-night card.
 * @param {any} night engine.reports.recent()[0]
 * @param {any} who whoView() of that night, or null
 */
export function heroView(night, who) {
  const s = night.summary || {};
  const short = !!s.short;
  return {
    href: `/sleep/night?id=${night.nightOf}`,
    date: fmtNight(night.nightOf),
    length: fmtDuration(night.end - night.start),
    value: short ? "—" : fmtNum(s.snoreMinutesPerHour, 1),
    unit: short ? "too short to summarise" : "min/h snoring",
    sub: short
      ? null
      : `${s.snoreEpisodes ?? 0} snore episodes · ${s.coughCount ?? 0} coughs · ` +
        `listened ${fmtPct(s.coveragePct)}`,
    who: who ? (who.empty ? "Who snored? Label a few clips to find out." : who.line) : null,
  };
}

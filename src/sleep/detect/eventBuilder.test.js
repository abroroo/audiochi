/** @jest-environment node */
import fc from "fast-check";
import { createEventBuilder } from "./eventBuilder";
import { createHysteresis } from "./hysteresis";
import { makeConfig } from "../core/config";

const config = makeConfig();
const HOP = 1000;
const WIN = 2000;
const win = (k, cls, p = 0.8, extra = {}) => ({
  start: k * HOP,
  end: k * HOP + WIN,
  cls,
  p,
  snrDb: 12,
  dbfs: -40,
  unknown: false,
  ...extra,
});

/** Feed a sequence of classes (null = inactive) and collect closed events. */
function run(classes, builder = createEventBuilder(config)) {
  const events = [];
  classes.forEach((cls, k) => events.push(...builder.push(win(k, cls)).closed));
  events.push(...builder.flush());
  return events;
}

describe("eventBuilder", () => {
  it("opens at the window start and ends at the last active window end", () => {
    const b = createEventBuilder(config);
    const first = b.push(win(5, "cough"));
    expect(first.opened).toMatchObject({ start: 5000, cls: "cough" });
    b.push(win(6, "cough"));
    const out = [...b.push(win(7, null)).closed, ...b.push(win(8, null)).closed];
    expect(out).toEqual([]); // 8+2 - 8 = 2 s gap, not more than mergeGapSec 2
    const closed = b.push(win(9, null)).closed;
    expect(closed).toHaveLength(1);
    expect(closed[0]).toMatchObject({ start: 5000, end: 8000, windows: 2, band: "light" });
  });

  it("merges across short gaps and closes on a class switch", () => {
    const events = run(["snore", null, "snore", "cough", "cough", null, null, null]);
    expect(events.map((e) => [e.cls, e.start, e.end])).toEqual([
      ["snore", 0, 4000],
      ["cough", 3000, 6000],
    ]);
  });

  it("drops events shorter than minSec", () => {
    const cfg = makeConfig({ events: { alarm: { minSec: 3 } } });
    const b = createEventBuilder(cfg);
    expect(run(["alarm", null, null, null, null], b)).toEqual([]);
    expect(b.stats().dropped).toBe(1);
  });

  it("splits events longer than events.maxSec", () => {
    const cfg = makeConfig({ events: { maxSec: 10 } });
    const b = createEventBuilder(cfg);
    const events = run(Array(25).fill("snore"), b);
    expect(events.map((e) => [e.start, e.end])).toEqual([
      [0, 10000],
      [10000, 20000],
      [20000, 26000],
    ]);
    expect(b.stats().splits).toBe(2);
  });

  it("flush caps the end at the last good frame", () => {
    const b = createEventBuilder(config);
    b.push(win(0, "talk"));
    b.push(win(1, "talk"));
    expect(b.current()).toMatchObject({ end: 3000 });
    expect(b.flush(2500)).toMatchObject([{ start: 0, end: 2500 }]);
    expect(b.flush()).toEqual([]);
  });

  it("records peak/mean scores, unknown share and band", () => {
    const b = createEventBuilder(config);
    b.push(win(0, "other", 0.6, { snrDb: 35, unknown: true }));
    b.push(win(1, "other", 1.0, { dbfs: -20 }));
    const [e] = b.flush();
    expect(e).toMatchObject({
      peakP: 1,
      meanP: 0.8,
      peakSnrDb: 35,
      peakDbfs: -20,
      band: "veryLoud",
      unknownShare: 0.5,
    });
  });
});

describe("eventBuilder properties", () => {
  const classes = ["snore", "cough", "talk", "breathing", "alarm", "other"];
  const seqArb = fc.array(fc.oneof(fc.constant(null), fc.constantFrom(...classes)), {
    maxLength: 300,
  });

  it("events never overlap within a class and each is at least minSec", () => {
    fc.assert(
      fc.property(seqArb, (seq) => {
        const events = run(seq);
        for (const c of classes) {
          const mine = events.filter((e) => e.cls === c);
          for (let i = 1; i < mine.length; i++) if (mine[i].start < mine[i - 1].end) return false;
        }
        return events.every((e) => e.end - e.start >= config.events[e.cls].minSec * 1000);
      }),
    );
  });

  it("per class, event time is bounded by active window time plus merged gaps", () => {
    fc.assert(
      fc.property(seqArb, (seq) => {
        const events = run(seq);
        return classes.every((c) => {
          const n = seq.filter((x) => x === c).length;
          const total = events.filter((e) => e.cls === c).reduce((s, e) => s + e.end - e.start, 0);
          return total <= n * (WIN + config.events[c].mergeGapSec * 1000);
        });
      }),
    );
  });

  it("feeding windows in one call or in pieces gives the same events", () => {
    fc.assert(
      fc.property(seqArb, fc.integer({ min: 0, max: 300 }), (seq, cut) => {
        const whole = run(seq);
        const b = createEventBuilder(config);
        const pieces = [];
        seq.slice(0, cut).forEach((c, k) => pieces.push(...b.push(win(k, c)).closed));
        seq
          .slice(cut)
          .forEach((c, k) => pieces.push(...b.push(win(k + Math.min(cut, seq.length), c)).closed));
        pieces.push(...b.flush());
        return JSON.stringify(pieces) === JSON.stringify(whole);
      }),
    );
  });

  it("hysteresis: no event opens below onP", () => {
    fc.assert(
      fc.property(
        fc.array(fc.double({ min: 0, max: 1, noNaN: true }), { maxLength: 200 }),
        (scores) => {
          const h = createHysteresis(config, classes);
          const b = createEventBuilder(config);
          let active = false;
          return scores.every((snore, k) => {
            const { cls, p } = h.push({ snore });
            const { opened } = b.push(win(k, cls, p));
            const ok = !opened || active || snore >= config.events.snore.onP;
            active = cls !== null;
            return ok;
          });
        },
      ),
    );
  });
});

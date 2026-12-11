/** @jest-environment node */
import { snoreScore, whoSnored } from "./whoSnored";

const ev = (id, cls, sec, extra = {}) => ({ id, cls, start: 0, end: sec * 1000, ...extra });
const lab = (eventId, verdict, cls = "snore") => ({ eventId, verdict, cls });

describe("whoSnored", () => {
  it("splits snores by label: me, partner, not sure yet, with minutes", () => {
    const events = [
      ev("a", "snore", 30),
      ev("b", "snore", 90),
      ev("c", "snore", 60),
      ev("d", "snore", 12),
      ev("e", "cough", 1),
      ev("f", "snore", 600, { suppressed: true }),
    ];
    const labels = [lab("a", "me"), lab("b", "partner"), lab("c", "partner"), lab("e", "me")];
    expect(whoSnored({ events, labels })).toEqual({
      me: { count: 1, minutes: 0.5 },
      partner: { count: 2, minutes: 2.5 },
      unsure: { count: 1, minutes: 0.2 },
      notSnore: 0,
      total: 4,
    });
  });

  it("'Not this' and 'something else' leave the split", () => {
    const events = [ev("a", "snore", 10), ev("b", "snore", 10), ev("c", "snore", 10)];
    const labels = [lab("a", "notThis"), lab("b", "other")];
    const s = whoSnored({ events, labels });
    expect(s).toMatchObject({ notSnore: 2, total: 1, unsure: { count: 1 } });
  });

  it("no snores, no labels", () => {
    expect(whoSnored({ events: [], labels: [] })).toMatchObject({ total: 0, notSnore: 0 });
  });
});

describe("snoreScore", () => {
  it("counts snore labels only, Me and Partner only", () => {
    const labels = [
      lab("a", "me"),
      lab("b", "partner"),
      lab("c", "partner"),
      lab("d", "notThis"),
      lab("e", "me", "cough"),
    ];
    expect(snoreScore(labels)).toEqual({ me: 1, partner: 2 });
    expect(snoreScore([])).toEqual({ me: 0, partner: 0 });
  });
});

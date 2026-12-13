/** @jest-environment node */
import { snoreScore, whoSnored } from "./whoSnored";

const ev = (id, cls, sec, extra = {}) => ({ id, cls, start: 0, end: sec * 1000, ...extra });
const lab = (eventId, verdict, cls = "snore", personId) => ({ eventId, verdict, cls, personId });

describe("whoSnored", () => {
  it("splits snores by label: me, each person, not sure yet, with minutes", () => {
    const events = [
      ev("a", "snore", 30),
      ev("b", "snore", 90),
      ev("c", "snore", 60),
      ev("d", "snore", 12),
      ev("e", "cough", 1),
      ev("f", "snore", 600, { suppressed: true }),
    ];
    // "b" is an old label without a person: it belongs to Partner (D51)
    const labels = [
      lab("a", "me"),
      lab("b", "partner"),
      lab("c", "partner", "snore", "p_sam"),
      lab("e", "me"),
    ];
    expect(whoSnored({ events, labels })).toEqual({
      me: { count: 1, minutes: 0.5 },
      people: { p_partner: { count: 1, minutes: 1.5 }, p_sam: { count: 1, minutes: 1 } },
      others: { count: 2, minutes: 2.5 },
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
  it("counts snore labels only, Me and each person", () => {
    const labels = [
      lab("a", "me"),
      lab("b", "partner"),
      lab("c", "partner", "snore", "p_jo"),
      lab("c2", "partner", "snore", "p_jo"),
      lab("d", "notThis"),
      lab("e", "me", "cough"),
    ];
    expect(snoreScore(labels)).toEqual({ me: 1, people: { p_partner: 1, p_jo: 2 }, others: 3 });
    expect(snoreScore([])).toEqual({ me: 0, people: {}, others: 0 });
  });
});

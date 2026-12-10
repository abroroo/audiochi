/** @jest-environment node */
import { HOLD_IDLE, holdLabel, holdProgress, holdReducer } from "./hold";

const o = { holdMs: 1500, confirmMs: 4000 };
const run = (events) => events.reduce((s, e) => holdReducer(s, e, o), HOLD_IDLE);

describe("hold to stop", () => {
  it("a long press confirms; a short tap asks for a second tap", () => {
    expect(
      run([
        { type: "down", at: 0 },
        { type: "tick", at: 1500 },
      ]).phase,
    ).toBe("done");
    expect(
      run([
        { type: "down", at: 0 },
        { type: "up", at: 1600 },
      ]).phase,
    ).toBe("done");
    const tapped = run([
      { type: "down", at: 0 },
      { type: "up", at: 200 },
    ]);
    expect(tapped.phase).toBe("confirming");
    expect(holdReducer(tapped, { type: "down", at: 900 }, o).phase).toBe("done");
    expect(holdReducer(tapped, { type: "tick", at: 4300 }, o)).toBe(HOLD_IDLE);
  });

  it("keyboard and screen readers confirm with two activations", () => {
    expect(run([{ type: "tap", at: 0 }]).phase).toBe("confirming");
    expect(
      run([
        { type: "tap", at: 0 },
        { type: "tap", at: 500 },
      ]).phase,
    ).toBe("done");
  });

  it("a cancelled press (finger slid off) does nothing; progress and labels follow", () => {
    expect(
      run([
        { type: "down", at: 0 },
        { type: "cancel", at: 300 },
      ]),
    ).toBe(HOLD_IDLE);
    expect(holdProgress({ phase: "holding", since: 0 }, 750, 1500)).toBe(0.5);
    expect(holdProgress(HOLD_IDLE, 750, 1500)).toBe(0);
    expect(holdLabel("confirming").hint).toMatch(/again/);
    const done = run([
      { type: "tap", at: 0 },
      { type: "tap", at: 1 },
    ]);
    expect(holdReducer(done, { type: "cancel", at: 2 }, o)).toBe(done);
  });
});

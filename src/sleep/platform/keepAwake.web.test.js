/** @jest-environment node */
import { createWebKeepAwake } from "./keepAwake.web";

function fakeNav({ refuse = false } = {}) {
  const sentinels = [];
  return {
    sentinels,
    wakeLock: {
      async request() {
        if (refuse) throw new Error("NotAllowedError");
        const l = {};
        const s = {
          released: false,
          addEventListener: (t, h) => (l[t] = h),
          release: async () => ((s.released = true), l.release?.()),
          lose: () => ((s.released = true), l.release()),
        };
        sentinels.push(s);
        return s;
      },
    },
  };
}

describe("web keep-awake", () => {
  it("acquires, reports a lost lock, and releases silently", async () => {
    const nav = fakeNav();
    const ka = createWebKeepAwake({ nav });
    const lost = jest.fn();
    ka.onLost(lost);
    expect(await ka.acquire()).toBe(true);
    expect(await ka.acquire()).toBe(true);
    expect(nav.sentinels).toHaveLength(1);
    nav.sentinels[0].lose();
    expect(lost).toHaveBeenCalledTimes(1);
    expect(ka.held()).toBe(false);
    await ka.acquire();
    await ka.release();
    expect(lost).toHaveBeenCalledTimes(1);
    expect(ka.held()).toBe(false);
  });

  it("returns false when refused or unsupported", async () => {
    expect(await createWebKeepAwake({ nav: fakeNav({ refuse: true }) }).acquire()).toBe(false);
    expect(await createWebKeepAwake({ nav: {} }).acquire()).toBe(false);
  });
});

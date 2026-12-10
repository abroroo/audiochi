/** @jest-environment jsdom */
import { createWebLifecycle, LIFECYCLE } from "./lifecycle.web";
import { SIGNALS } from "../session/names";

describe("web lifecycle", () => {
  it("emits supervisor signal names for page events", () => {
    const lc = createWebLifecycle({ doc: document, win: window });
    const seen = [];
    const off = lc.on((s) => seen.push(s));
    document.dispatchEvent(new Event("visibilitychange"));
    window.dispatchEvent(new Event("pagehide"));
    window.dispatchEvent(new Event("pageshow"));
    off();
    window.dispatchEvent(new Event("pageshow"));
    expect(seen).toEqual(["VISIBLE", "PAGE_HIDE", "PAGE_SHOW"]);
    expect(lc.hidden()).toBe(false);
    Object.values(LIFECYCLE).forEach((s) => expect(SIGNALS[s]).toBe(s));
  });
});

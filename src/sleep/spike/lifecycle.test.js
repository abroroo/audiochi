import { attachPageEvents } from "./lifecycle";
import { FakeDoc } from "./__fixtures__/fakes";

describe("attachPageEvents", () => {
  it("reports page and device events until detached", () => {
    const doc = new FakeDoc();
    const win = new EventTarget();
    const mediaDevices = new EventTarget();
    const events = [];
    const detach = attachPageEvents({
      doc, win, mediaDevices, onEvent: (type, detail) => events.push([type, detail]),
    });
    doc.setVisibility("hidden");
    win.dispatchEvent(Object.assign(new Event("pagehide"), { persisted: true }));
    win.dispatchEvent(new Event("pageshow"));
    doc.dispatchEvent(new Event("freeze"));
    mediaDevices.dispatchEvent(new Event("devicechange"));
    detach();
    doc.setVisibility("visible");
    expect(events).toEqual([
      ["page/visibilitychange", { state: "hidden" }],
      ["page/pagehide", { persisted: true }],
      ["page/pageshow", { persisted: false }],
      ["page/freeze", undefined],
      ["media/devicechange", undefined],
    ]);
  });
});

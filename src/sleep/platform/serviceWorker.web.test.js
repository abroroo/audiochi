/** @jest-environment node */
import { createSwUpdater } from "./serviceWorker.web";

function target() {
  const fns = {};
  return {
    addEventListener: (t, fn) => (fns[t] = fns[t] || []).push(fn),
    fire: (t) => (fns[t] || []).forEach((fn) => fn()),
  };
}

function setup({ busy = false, controller = {} } = {}) {
  const active = { postMessage: jest.fn() };
  const reg = { ...target(), waiting: null, installing: null, update: jest.fn(async () => {}) };
  const container = {
    ...target(),
    controller,
    register: jest.fn(async () => reg),
    ready: Promise.resolve({ active }),
  };
  const state = { busy };
  const onUpdated = jest.fn();
  const sw = createSwUpdater({
    container,
    url: "/sleep-sw.js",
    scope: "/sleep",
    isBusy: () => state.busy,
    resourceUrls: () => ["/_next/static/a.js"],
    onUpdated,
  });
  const newWorker = () => ({ ...target(), state: "installing", postMessage: jest.fn() });
  return { sw, reg, container, active, state, onUpdated, newWorker };
}

describe("service worker updater", () => {
  it("registers with the sleep scope and hands over loaded URLs", async () => {
    const t = setup();
    expect(await t.sw.register()).toBe(true);
    expect(t.container.register).toHaveBeenCalledWith("/sleep-sw.js", {
      scope: "/sleep",
      updateViaCache: "none",
    });
    expect(t.active.postMessage).toHaveBeenCalledWith({
      type: "CACHE_URLS",
      urls: ["/_next/static/a.js"],
    });
  });

  it("holds an update while a night runs and applies it once idle", async () => {
    const t = setup({ busy: true });
    await t.sw.register();
    const w = t.newWorker();
    t.reg.installing = w;
    t.reg.fire("updatefound");
    w.state = "installed";
    w.fire("statechange");
    expect(t.sw.pending()).toBe(true);
    expect(w.postMessage).not.toHaveBeenCalled();
    await t.sw.checkForUpdate();
    expect(t.reg.update).not.toHaveBeenCalled();
    t.state.busy = false;
    expect(t.sw.applyIfIdle()).toBe(true);
    expect(w.postMessage).toHaveBeenCalledWith({ type: "SKIP_WAITING" });
    t.container.fire("controllerchange");
    expect(t.onUpdated).toHaveBeenCalled();
  });

  it("does nothing without service worker support or when registration fails", async () => {
    expect(await createSwUpdater({ container: null, isBusy: () => false }).register()).toBe(false);
    const t = setup();
    t.container.register.mockRejectedValue(new Error("insecure"));
    expect(await t.sw.register()).toBe(false);
  });
});

/** @jest-environment node */
/**
 * The sleep service worker: routing, caching strategies, versioned caches, and the generated
 * worker (scripts/build-sw.mjs) wiring the handlers without ever calling skipWaiting itself.
 */
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { createSwHandlers, routeFor, staleCaches, cacheName } from "./swCore";

const ORIGIN = "https://app.test";
const PRECACHE = ["/models/m.json", "/ort/ort.wasm"];
const ctx = { origin: ORIGIN, scope: "/sleep", precache: PRECACHE, bypass: ["/sleep/spike"] };
const route = (p, navigate = false) => routeFor(new URL(p, ORIGIN), { ...ctx, navigate });

function fakeCaches() {
  const stores = new Map();
  const cache = (name) => {
    if (!stores.has(name)) stores.set(name, new Map());
    const m = stores.get(name);
    const key = (r) => (typeof r === "string" ? new URL(r, ORIGIN).href : r.url);
    return {
      match: async (r) => m.get(key(r)),
      put: async (r, res) => void m.set(key(r), res),
      add: async (u) => void m.set(key(u), { ok: true, body: `net:${u}` }),
      addAll: async (us) => us.forEach((u) => m.set(key(u), { ok: true, body: `net:${u}` })),
    };
  };
  return {
    stores,
    open: async (name) => cache(name),
    keys: async () => [...stores.keys()],
    delete: async (name) => stores.delete(name),
  };
}

function setup({ online = true } = {}) {
  const caches = fakeCaches();
  const fetchImpl = jest.fn(async (r) => {
    if (!online) throw new TypeError("offline");
    return {
      ok: true,
      body: `net:${r.url}`,
      clone() {
        return this;
      },
    };
  });
  const h = createSwHandlers({ caches, fetchImpl, version: "v2", shell: ["/sleep/debug"], ...ctx });
  const req = (p, mode = "cors", method = "GET") => ({
    url: new URL(p, ORIGIN).href,
    mode,
    method,
  });
  return { h, caches, fetchImpl, req };
}

describe("sleep service worker", () => {
  it("routes only same-origin sleep traffic; the spike and other pages pass through", () => {
    expect(route("/sleep", true)).toBe("page");
    expect(route("/sleep/night/1", true)).toBe("page");
    expect(route("/", true)).toBe("pass");
    expect(route("/sleepy", true)).toBe("pass");
    expect(route("/sleep/spike", true)).toBe("pass");
    expect(route("/models/m.json")).toBe("asset");
    expect(route("/_next/static/chunks/a.js")).toBe("static");
    expect(route("/api/x")).toBe("pass");
    expect(routeFor(new URL("https://cdn.test/models/m.json"), { ...ctx, navigate: false })).toBe(
      "pass",
    );
  });

  it("precaches on install and deletes only its own stale caches on activate", async () => {
    const { h, caches } = setup();
    caches.stores.set(cacheName("v1"), new Map());
    caches.stores.set("audiochi-main", new Map());
    await h.install();
    expect([...caches.stores.get(cacheName("v2")).keys()]).toEqual([
      `${ORIGIN}/models/m.json`,
      `${ORIGIN}/ort/ort.wasm`,
      `${ORIGIN}/sleep/debug`,
    ]);
    await h.activate();
    expect([...caches.stores.keys()].sort()).toEqual(["audiochi-main", cacheName("v2")]);
    expect(staleCaches(["audiochi-sleep-a", "x"], "b")).toEqual(["audiochi-sleep-a"]);
  });

  it("serves assets cache-first (offline at night) and fills static chunks at runtime", async () => {
    const { h, fetchImpl, req } = setup();
    await h.install();
    expect((await h.respond(req("/models/m.json"))).body).toBe("net:/models/m.json");
    expect(fetchImpl).not.toHaveBeenCalled();
    await h.respond(req("/_next/static/a.js"));
    await h.respond(req("/_next/static/a.js"));
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  it("serves pages network-first, falling back to the cached copy offline", async () => {
    const online = setup();
    await online.h.respond(online.req("/sleep/debug", "navigate"));
    expect(online.fetchImpl).toHaveBeenCalledTimes(1);
    const offline = setup({ online: false });
    await offline.h.install();
    expect((await offline.h.respond(offline.req("/sleep/debug", "navigate"))).body).toBe(
      "net:/sleep/debug",
    );
    await expect(offline.h.respond(offline.req("/sleep/other", "navigate"))).rejects.toThrow();
  });

  it("leaves non-GET and pass-through requests to the browser", () => {
    const { h, req } = setup();
    expect(h.respond(req("/sleep", "navigate", "POST"))).toBeNull();
    expect(h.respond(req("/", "navigate"))).toBeNull();
    expect(h.respond(req("/sleep/spike", "navigate"))).toBeNull();
  });

  it("caches URLs the page loaded before it was controlled, ignoring others", async () => {
    const { h, caches } = setup();
    const n = await h.cacheUrls([`${ORIGIN}/_next/static/b.js`, `${ORIGIN}/sleep/debug`, "/x.png"]);
    expect(n).toBe(2);
    expect(caches.stores.get(cacheName("v2")).size).toBe(2);
  });
});

describe("generated worker (scripts/build-sw.mjs)", () => {
  const root = path.join(__dirname, "../../..");
  const read = (p) => fs.readFileSync(path.join(root, p), "utf8");

  /** Mirror of buildSwSource (the script is ESM-only and runs under plain node). */
  function build(swConfig) {
    const core = read("src/sleep/sw/swCore.js").replace(
      /^export\s+(?=(class|function|const|let)\b)/gm,
      "",
    );
    return read("scripts/sleep-sw.template.js")
      .replace("/*__SW_CORE__*/", core.trim())
      .replace("/*__SW_CONFIG__*/", JSON.stringify(swConfig));
  }

  it("wires install/activate/fetch/message and skips waiting only when asked", () => {
    const listeners = {};
    const self = {
      caches: fakeCaches(),
      location: { origin: ORIGIN },
      clients: { claim: jest.fn(async () => {}) },
      skipWaiting: jest.fn(),
      addEventListener: (type, fn) => (listeners[type] = fn),
    };
    const config = { version: "v", precache: PRECACHE, shell: [], scope: "/sleep", bypass: [] };
    vm.runInNewContext(build(config), { self, fetch: async () => ({}), URL });
    expect(Object.keys(listeners).sort()).toEqual(["activate", "fetch", "install", "message"]);
    const waits = [];
    listeners.install({ waitUntil: (p) => waits.push(p) });
    expect(self.skipWaiting).not.toHaveBeenCalled();
    listeners.message({ data: { type: "SKIP_WAITING" }, waitUntil: () => {} });
    expect(self.skipWaiting).toHaveBeenCalledTimes(1);
    const respondWith = jest.fn();
    listeners.fetch({
      request: { url: `${ORIGIN}/`, mode: "navigate", method: "GET" },
      respondWith,
    });
    expect(respondWith).not.toHaveBeenCalled();
    return Promise.all(waits);
  });
});

describe("build-sw constants", () => {
  it("match the engine config (model, space, worklet, scope) and the copied ORT files", () => {
    const { DEFAULTS } = jest.requireActual("../core/config/defaults");
    const root = path.join(__dirname, "../../..");
    const script = fs.readFileSync(path.join(root, "scripts/build-sw.mjs"), "utf8");
    const ort = fs.readFileSync(path.join(root, "scripts/copy-ort-wasm.mjs"), "utf8");
    for (const v of [
      DEFAULTS.model.metadataUrl,
      DEFAULTS.model.spaceUrl,
      DEFAULTS.capture.workletUrl,
    ]) {
      expect(script).toContain(`"${v}"`);
    }
    expect(script).toContain(`SCOPE = "${DEFAULTS.sw.scope}"`);
    for (const f of ort.match(/"ort-wasm[^"]+"/g)) expect(script).toContain(`/ort/${f.slice(1)}`);
  });
});

describe("build-sw shell list", () => {
  it("lists every page of the sleep app and its manifest and icons", () => {
    const root = path.join(__dirname, "../../..");
    const script = fs.readFileSync(path.join(root, "scripts/build-sw.mjs"), "utf8");
    const app = path.join(root, "src/app/sleep/(app)");
    const pages = fs
      .readdirSync(app, { withFileTypes: true })
      .filter((d) => d.isDirectory() && fs.existsSync(path.join(app, d.name, "page.js")))
      .map((d) => `/sleep/${d.name}`);
    for (const p of ["/sleep", ...pages]) expect(script).toContain(`"${p}"`);
    const manifest = JSON.parse(fs.readFileSync(path.join(root, "public/sleep.webmanifest"), "utf8"));
    expect(manifest).toMatchObject({ start_url: "/sleep?src=pwa", id: "/sleep", scope: "/sleep" });
    for (const icon of manifest.icons) {
      expect(script).toContain(`"${icon.src}"`);
      expect(fs.existsSync(path.join(root, "public", icon.src))).toBe(true);
    }
  });
});

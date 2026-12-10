/** @jest-environment node */
/* Enforces the dependency rules of docs/sleep/10 (instead of an ESLint rule: the repo has no
 * ESLint). Each folder may import only the folders listed; pure folders touch no browser globals.
 */
import fs from "node:fs";
import path from "node:path";

const ROOT = __dirname;
const ALLOWED = {
  core: ["core"],
  platform: ["core"],
  capture: ["core", "ml", "utility"],
  worker: ["core", "ml"],
  detect: ["core", "ml", "capture"],
  analytics: ["core", "detect"],
  session: ["core", "capture", "detect", "analytics"],
  store: ["core"],
  clips: ["core", "capture"],
  sw: [], // inlined into public/sleep-sw.js: no imports at all
  services: ["core", "analytics"], // repos and stores are injected by the facade
  view: ["core", "analytics", "session"], // session: state names only
};
const PURE = ["core", "detect", "analytics", "session", "store", "clips", "sw", "services", "view"];
const GLOBALS =
  /\b(window|document|navigator|self)\.|\b(indexedDB|AudioContext|localStorage)\b|(performance|Date)\.now/;
const GLOBAL_EXCEPTIONS = ["core/clock.js"]; // the real clock is the one place that reads time

function files(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((d) => {
    const p = path.join(dir, d.name);
    if (d.isDirectory())
      return ["spike", "__sim__", "__fixtures__"].includes(d.name) ? [] : files(p);
    return /\.js$/.test(d.name) && !/\.test\.js$/.test(d.name) ? [p] : [];
  });
}

const sources = files(ROOT).map((p) => ({
  rel: path.relative(ROOT, p),
  text: fs.readFileSync(p, "utf8"),
}));
const stripComments = (t) => t.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");

describe("sleep engine boundaries", () => {
  it.each(sources.map((s) => [s.rel, s]))("%s imports only allowed folders", (rel, { text }) => {
    const area = rel.split(path.sep)[0];
    if (!ALLOWED[area]) return; // index.js may wire anything
    const imports = [...text.matchAll(/from\s+"(\.[^"]+)"/g)].map((m) => m[1]);
    for (const spec of imports) {
      const target = path.relative(ROOT, path.resolve(path.dirname(path.join(ROOT, rel)), spec));
      const top = target.startsWith("..") ? target.split(path.sep)[1] : target.split(path.sep)[0];
      expect([rel, top]).toEqual([rel, expect.toBeOneOf([area, ...ALLOWED[area]])]);
    }
  });

  it.each(sources.filter((s) => PURE.includes(s.rel.split(path.sep)[0])).map((s) => [s.rel, s]))(
    "%s touches no browser globals",
    (rel, { text }) => {
      if (GLOBAL_EXCEPTIONS.includes(rel)) return;
      expect(stripComments(text)).not.toMatch(GLOBALS);
    },
  );

  it("keeps files atomic: at most 150 lines and 100 characters per line", () => {
    const tooLong = sources.flatMap(({ rel, text }) => {
      const lines = text.split("\n");
      const out = lines.length > 151 ? [`${rel}: ${lines.length} lines`] : [];
      lines.forEach((l, i) => l.length > 100 && out.push(`${rel}:${i + 1} is ${l.length} chars`));
      return out;
    });
    expect(tooLong).toEqual([]);
  });
});

/* The screens (10, "Dependency rules"): components → hooks only; hooks → the engine facade
 * (src/sleep/index.js) and the pure view layer (src/sleep/view) only; pages → components. */
const SRC = path.join(ROOT, "..");
const UI = { components: "components/sleep", hooks: "hooks/sleep", pages: "app/sleep/(app)" };

function uiFiles(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((d) => {
    const p = path.join(dir, d.name);
    if (d.isDirectory()) return d.name === "__fixtures__" ? [] : uiFiles(p);
    return /\.jsx?$/.test(d.name) && !/\.test\.js$/.test(d.name) ? [p] : [];
  });
}

const ui = Object.entries(UI).flatMap(([kind, rel]) =>
  uiFiles(path.join(SRC, rel)).map((p) => ({
    kind,
    rel: path.relative(SRC, p),
    dir: path.dirname(p),
    text: fs.readFileSync(p, "utf8"),
  })),
);
const targets = (f) =>
  [...f.text.matchAll(/from\s+"(\.[^"]+)"/g)].map((m) =>
    path.relative(SRC, path.resolve(f.dir, m[1])),
  );

describe("sleep screens boundaries", () => {
  it("finds the screens", () => {
    expect(ui.filter((f) => f.kind === "components").length).toBeGreaterThan(20);
  });

  it.each(ui.map((f) => [f.rel, f]))("%s imports only what its layer may", (rel, f) => {
    const allowed = {
      components: (t) => t.startsWith("components/sleep") || t.startsWith("hooks/sleep"),
      hooks: (t) => t.startsWith("hooks/sleep") || t === "sleep" || t === "sleep/view",
      pages: (t) => t.startsWith("components/sleep"),
    }[f.kind];
    for (const t of targets(f)) expect([rel, t, allowed(t)]).toEqual([rel, t, true]);
  });

  it("keeps screen files atomic and the wording wellness-only", () => {
    const bad = [...ui, ...sources.filter((s) => s.rel.startsWith("view"))].flatMap((f) => {
      const lines = f.text.split("\n");
      const out = lines.length > 151 ? [`${f.rel}: ${lines.length} lines`] : [];
      lines.forEach((l, i) => l.length > 100 && out.push(`${f.rel}:${i + 1} is ${l.length} chars`));
      if (/apnea|\bAHI\b|diagnos(e|is)\b(?! or rule out)/i.test(stripComments(f.text))) {
        out.push(`${f.rel}: medical wording`);
      }
      return out;
    });
    expect(bad).toEqual([]);
  });
});

expect.extend({
  toBeOneOf(received, list) {
    const pass = list.includes(received);
    return { pass, message: () => `expected ${received} to be one of ${list.join(", ")}` };
  },
});

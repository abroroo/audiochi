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
};
const PURE = ["core", "detect", "analytics", "session", "store", "clips", "sw"];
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

expect.extend({
  toBeOneOf(received, list) {
    const pass = list.includes(received);
    return { pass, message: () => `expected ${received} to be one of ${list.join(", ")}` };
  },
});

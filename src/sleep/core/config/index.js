/**
 * makeConfig: defaults + validated user overrides → one frozen config with a version and a
 * content hash. Bad overrides are dropped (and reported), never fatal.
 */
import { CONFIG_VERSION, DEFAULTS } from "./defaults";
import { CROSS_RULES, OPEN_PATHS, checkLabelMap, checkValue } from "./schema";
import { hashConfig } from "./hash";

const isPlainObject = (v) => v !== null && typeof v === "object" && !Array.isArray(v);

function clone(v) {
  if (Array.isArray(v)) return v.map(clone);
  if (isPlainObject(v)) return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, clone(x)]));
  return v;
}

function deepFreeze(v) {
  if (v && typeof v === "object") {
    Object.values(v).forEach(deepFreeze);
    Object.freeze(v);
  }
  return v;
}

function getPath(obj, path) {
  return path.split(".").reduce((o, k) => (o == null ? undefined : o[k]), obj);
}

function setPath(obj, path, value) {
  const keys = path.split(".");
  const last = keys.pop();
  const parent = keys.reduce((o, k) => o[k], obj);
  parent[last] = value;
}

/** Walk override leaves, applying each valid one onto `target`. */
function applyOverrides(target, overrides, prefix, warnings) {
  for (const [key, value] of Object.entries(overrides)) {
    const path = prefix ? `${prefix}.${key}` : key;
    const fallback = getPath(DEFAULTS, path);
    if (OPEN_PATHS.includes(path)) {
      const reason = checkLabelMap(value);
      if (reason) warnings.push({ path, reason });
      else setPath(target, path, clone(value));
    } else if (isPlainObject(value) && isPlainObject(fallback)) {
      applyOverrides(target, value, path, warnings);
    } else {
      const reason = checkValue(path, value, fallback);
      if (reason) warnings.push({ path, reason });
      else setPath(target, path, clone(value));
    }
  }
}

/**
 * @param {object} [overrides] partial config (user settings, experiments, tests)
 * @param {{ log?: { warn(where: string, message: string, data?: any): void } }} [opts]
 * @returns {Readonly<typeof DEFAULTS & { version: string, hash: string,
 *   warnings: {path: string, reason: string}[] }>}
 */
export function makeConfig(overrides = {}, { log } = {}) {
  const warnings = [];
  const merged = clone(DEFAULTS);
  if (isPlainObject(overrides)) applyOverrides(merged, overrides, "", warnings);
  else warnings.push({ path: "", reason: "overrides must be an object" });

  for (const rule of CROSS_RULES) {
    const reason = rule.check(merged);
    if (!reason) continue;
    for (const p of rule.paths(merged)) setPath(merged, p, clone(getPath(DEFAULTS, p)));
    warnings.push({ path: rule.paths(merged).join(","), reason });
  }

  for (const w of warnings) log?.warn("config", `override dropped: ${w.path} (${w.reason})`);
  const hash = hashConfig(merged);
  return deepFreeze({ ...merged, version: CONFIG_VERSION, hash, warnings });
}

export { DEFAULTS, CONFIG_VERSION };

/** Fake platform for simulated nights: every adapter, with switches and event triggers. */

function emitter() {
  const fns = new Set();
  return {
    on: (fn) => (fns.add(fn), () => fns.delete(fn)),
    fire: (...a) => fns.forEach((f) => f(...a)),
  };
}

export function createFakePlatform({ timeZone = "Europe/Berlin" } = {}) {
  const lifecycle = emitter();
  const lost = emitter();
  const power = emitter();
  let held = false;
  const state = { charging: true, level: 1, wakeOk: true };
  return {
    state,
    capabilities: { has: { wakeLock: true, standalone: true }, missing: [] },
    info: () => ({ ua: "sim", standalone: true, timeZone }),
    micPermission: async () => "granted",
    lifecycle: { on: lifecycle.on, fire: lifecycle.fire },
    keepAwake: {
      acquire: async () => (held = state.wakeOk),
      release: async () => void (held = false),
      held: () => held,
      onLost: lost.on,
      lose: () => ((held = false), lost.fire()),
    },
    power: {
      charging: async () => state.charging,
      level: async () => state.level,
      onChange: power.on,
      fire: power.fire,
    },
    singleInstance: { acquire: async () => true, release: async () => {}, busy: async () => false },
  };
}

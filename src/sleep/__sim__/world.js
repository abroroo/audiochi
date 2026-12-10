/**
 * The simulated world: a fake microphone (100 ms blocks from a night script, on the fake
 * clock), a fake inference worker that "recognises" sounds by their amplitude, and switches
 * for faults (muted track, ended track, failing reopen, hung worker).
 */
import { SleepError, ERROR_CODES } from "../core/errors";
import { KINDS, FLOOR_AMP } from "./script";

/** Deterministic noise block in [-amp, amp]. */
function noiseBlock(n, amp, seed) {
  let s = seed >>> 0;
  return Float32Array.from({ length: n }, () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return ((s / 2 ** 32) * 2 - 1) * amp;
  });
}

/** Square wave at `amp` plus floor noise: |x| stays within FLOOR_AMP of amp. */
function soundBlock(n, amp, seed) {
  const noise = noiseBlock(n, FLOOR_AMP, seed);
  return Float32Array.from(noise, (v, i) => (i % 40 < 20 ? amp : -amp) + v);
}

/**
 * @param {{ clock: any, config: any, script: any, startAt: number, labels: string[] }} opts
 */
export function createWorld({ clock, config, script, startAt, labels }) {
  const n = Math.round((config.capture.modelRate * config.capture.blockMs) / 1000);
  const quiet = [noiseBlock(n, FLOOR_AMP, 1), noiseBlock(n, FLOOR_AMP, 2)];
  const loud = Object.fromEntries(
    Object.entries(KINDS).map(([k, v]) => [k, soundBlock(n, v.amp, 3)]),
  );
  const buf = new Float32Array(n);
  const world = {
    muted: false,
    ended: false,
    failOpens: 0,
    blocks: 0,
    worker: null,
    workersSpawned: 0,
    handles: null,
  };

  function block(k) {
    const kind = script.at(clock.now() - startAt - config.capture.blockMs / 2);
    buf.set(kind ? loud[kind] : quiet[k & 1]);
    return buf;
  }

  world.makeCapture = (handles) => {
    world.handles = handles;
    let timer = null;
    let seq = 0;
    const pump = () => {
      timer = clock.setTimeout(pump, config.capture.blockMs);
      if (world.muted || world.ended) return;
      world.blocks++;
      handles.onBlock({
        pcm: block(seq),
        rms: 0,
        peak: 0,
        seq: seq++,
        dropped: 0,
        at: clock.now(),
      });
    };
    const open = async () => {
      if (world.failOpens > 0 || world.muted) {
        world.failOpens = Math.max(0, world.failOpens - 1);
        throw new SleepError(ERROR_CODES.CAPTURE_FAILED, "simulated reopen failure");
      }
      world.ended = false;
      if (timer === null) timer = clock.setTimeout(pump, config.capture.blockMs);
      return { deviceRate: 48000 };
    };
    return {
      open,
      recover: open,
      async close() {
        if (timer !== null) clock.clearTimeout(timer);
        timer = null;
      },
      dispose() {},
      stats: () => ({ blocks: world.blocks }),
    };
  };

  /** Fake worker: dominant kind by sample count at its amplitude, or flat logits. */
  const amps = Float64Array.from(Object.values(KINDS), (v) => v.amp);
  const index = Object.values(KINDS).map((v) => labels.indexOf(v.label));
  const counts = new Float64Array(amps.length);
  const STRIDE = 16;
  function answer(pcm) {
    counts.fill(0);
    const tol = FLOOR_AMP * 1.5;
    for (let i = 0; i < pcm.length; i += STRIDE) {
      const a = pcm[i] < 0 ? -pcm[i] : pcm[i];
      for (let k = 0; k < amps.length; k++)
        if (a - amps[k] <= tol && amps[k] - a <= tol) counts[k] += STRIDE;
    }
    let best = 0;
    for (let k = 1; k < amps.length; k++) if (counts[k] > counts[best]) best = k;
    const logits = new Float32Array(labels.length);
    if (counts[best] >= 0.3 * config.capture.modelRate) logits[index[best]] = 12;
    return logits;
  }

  world.spawn = () => {
    world.workersSpawned++;
    const w = {
      postMessage(msg) {
        if (w.hung) return;
        const reply =
          msg.type === "load"
            ? { type: "loaded", meta: world.meta }
            : {
                type: "result",
                id: msg.id,
                logits: answer(new Float32Array(msg.buffer)),
                embedding: null,
                ms: 20,
                buffer: msg.buffer,
              };
        clock.setTimeout(() => !w.dead && w.onmessage({ data: reply }), 20);
      },
      terminate() {
        w.dead = true;
      },
    };
    world.worker = w;
    return w;
  };
  /** The current worker stops answering (a crash the client only sees as a timeout). */
  world.crashWorker = () => {
    world.worker.hung = true;
  };
  world.meta = {
    labels,
    temperature: 1,
    unknownEnergyThreshold: -5.4525,
    sampleRate: 16000,
    windowSeconds: 2,
    model: "sim.onnx",
  };
  return world;
}

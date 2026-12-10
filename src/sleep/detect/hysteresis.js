/**
 * On/off thresholds per class (events.<class>.onP / offP), then one winner per window: the
 * highest-scoring active class, ties broken by labels.priority. Two thresholds stop an event
 * from flickering when the score hovers around one value.
 */

/**
 * @param {any} config
 * @param {string[]} classes
 * @returns {{ push(smoothed: Record<string, number>): { cls: string|null, p: number },
 *   isActive(cls: string): boolean, reset(): void }}
 */
export function createHysteresis(config, classes) {
  const active = Object.fromEntries(classes.map((c) => [c, false]));
  const priority = config.labels.priority;
  const rank = Object.fromEntries(
    classes.map((c) => [c, priority.includes(c) ? priority.indexOf(c) : priority.length]),
  );
  const out = { cls: null, p: 0 };

  return {
    push(smoothed) {
      out.cls = null;
      out.p = 0;
      for (const c of classes) {
        const s = smoothed[c] || 0;
        const { onP, offP } = config.events[c];
        if (!active[c] && s >= onP) active[c] = true;
        else if (active[c] && s < offP) active[c] = false;
        if (!active[c]) continue;
        if (out.cls === null || s > out.p || (s === out.p && rank[c] < rank[out.cls])) {
          out.cls = c;
          out.p = s;
        }
      }
      return out;
    },
    isActive: (c) => active[c],
    reset() {
      for (const c of classes) active[c] = false;
    },
  };
}

/**
 * Collapses the 50 ESC-50 probabilities into bedroom classes (labels.map). Each bedroom score
 * is the sum of its mapped probabilities; "other" takes everything unmapped. Speech (from the
 * embedding space) moves the unmapped mass to "talk"; an unknown window with no confident
 * bedroom class becomes "other" entirely (labels.unknownOverrideP).
 */

/**
 * @param {any} config
 * @param {string[]} modelLabels meta.labels, in logit order
 * @returns {{ classes: string[], missing: string[],
 *   map(input: { probs: ArrayLike<number>, unknown: boolean, speech: boolean },
 *     out?: Record<string, number>): { scores: Record<string, number>, top: string, p: number } }}
 */
export function createLabelMap(config, modelLabels) {
  const { map, classes, talkFromSpeech, unknownOverrideP, priority } = config.labels;
  const indexOf = new Map(modelLabels.map((l, i) => [l, i]));
  const missing = [];
  const owner = new Array(modelLabels.length).fill("other");
  for (const cls of classes) {
    for (const label of map[cls] || []) {
      if (indexOf.has(label)) owner[indexOf.get(label)] = cls;
      else missing.push(label);
    }
  }
  for (const cls of Object.keys(map)) if (!classes.includes(cls)) missing.push(`class:${cls}`);
  const rank = (c) => {
    const r = priority.indexOf(c);
    return r < 0 ? priority.length : r;
  };

  function map_({ probs, unknown, speech }, out = {}) {
    for (const c of classes) out[c] = 0;
    for (let i = 0; i < probs.length; i++) out[owner[i]] += probs[i];
    if (speech && talkFromSpeech && classes.includes("talk")) {
      out.talk += out.other;
      out.other = 0;
    }
    if (unknown) {
      let best = 0;
      for (const c of classes) if (c !== "other" && out[c] > best) best = out[c];
      if (best < unknownOverrideP) {
        for (const c of classes) out[c] = 0;
        out.other = 1;
      }
    }
    let top = "other";
    for (const c of classes) {
      if (out[c] > out[top] || (out[c] === out[top] && rank(c) < rank(top))) top = c;
    }
    return { scores: out, top, p: out[top] };
  }

  return { classes: [...classes], missing, map: map_ };
}

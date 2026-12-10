/**
 * The night tags offered on first use (13, open question 6). Data, not behaviour: people can
 * archive these and add their own in settings.
 */
export const DEFAULT_TAGS = Object.freeze([
  { id: "tag_alcohol", name: "Alcohol", kind: "factor" },
  { id: "tag_lateMeal", name: "Late meal", kind: "factor" },
  { id: "tag_congestion", name: "Congestion", kind: "factor" },
  { id: "tag_sideSleep", name: "Side sleeping", kind: "remedy" },
  { id: "tag_exercise", name: "Exercise", kind: "factor" },
  { id: "tag_caffeine", name: "Caffeine", kind: "factor" },
  { id: "tag_nasalStrip", name: "Nasal strip", kind: "remedy" },
  { id: "tag_mouthTape", name: "Mouth tape", kind: "remedy" },
]);

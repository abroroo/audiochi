/**
 * Store names, the database name and the version-1 schema (06, "Stores"). Only repos and the
 * store backends use these names. Each schema snapshot is frozen data: later versions add a
 * new snapshot and a migration, they never edit an old one.
 */

export const DB_NAME = "audiochi-sleep";
export const CLIP_DIR = "sleep-clips";

export const STORES = Object.freeze({
  META: "meta",
  SESSIONS: "sessions",
  EVENTS: "events",
  EPISODES: "episodes",
  GAPS: "gaps",
  MINUTES: "minutes",
  CLIPS: "clips",
  CLIP_BLOBS: "clipBlobs",
  LABELS: "labels",
  TAGS: "tags",
  SETTINGS: "settings",
  LOGS: "logs",
});

const bySession = { bySession: ["sessionId", "start"] };

/**
 * @typedef {{ keyPath: string|string[], indexes?: Record<string, string|string[]> }} StoreDef
 * @type {Readonly<Record<string, StoreDef>>}
 */
export const SCHEMA_V1 = Object.freeze({
  meta: { keyPath: "key" },
  sessions: {
    keyPath: "id",
    indexes: { byNight: "nightOf", byStart: "start", byStatus: "status" },
  },
  events: { keyPath: "id", indexes: { ...bySession, byClass: ["cls", "start"] } },
  episodes: { keyPath: "id", indexes: bySession },
  gaps: { keyPath: "id", indexes: bySession },
  minutes: { keyPath: ["sessionId", "t"], indexes: { byTime: "t" } },
  clips: { keyPath: "id", indexes: { ...bySession, byExpiry: "expiresAt" } },
  clipBlobs: { keyPath: "id" },
  labels: { keyPath: "eventId", indexes: { byClass: "cls", byVerdict: "verdict" } },
  tags: { keyPath: "id" },
  settings: { keyPath: "key" },
  logs: { keyPath: ["sessionId", "seq"] },
});

/** Stores included in a JSON export (06, "Export and import"), in export order. */
export const EXPORT_STORES = Object.freeze([
  STORES.SESSIONS,
  STORES.EVENTS,
  STORES.EPISODES,
  STORES.GAPS,
  STORES.MINUTES,
  STORES.LABELS,
  STORES.TAGS,
  STORES.SETTINGS,
]);

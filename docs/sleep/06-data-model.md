# 06 · Data model and storage

All persistence goes through two interfaces ([03](03-architecture.md)): `RecordStore` (records)
and `ClipStore` (audio bytes). Repos (`store/repos/*.js`) are the only callers; nothing else
knows store names.

## Database

- IndexedDB database `audiochi-sleep`, schema version tracked in the `meta` store and in the
  IndexedDB version number.
- Clips in OPFS directory `/sleep-clips/`, file name `<clipId>.wav`. When OPFS is missing or
  fails a probe write, the `idbClipStore` writes blobs into the `clipBlobs` store instead.

## Stores

| Store | Key | Indexes | Written |
|---|---|---|---|
| `meta` | `key` | — | migrations |
| `sessions` | `id` | `byNight` (`nightOf`), `byStart` (`start`), `byStatus` (`status`) | at arm, heartbeat, close |
| `events` | `id` | `bySession` (`[sessionId, start]`), `byClass` (`[cls, start]`) | batched |
| `episodes` | `id` | `bySession` (`[sessionId, start]`) | batched |
| `gaps` | `id` | `bySession` (`[sessionId, start]`) | immediately |
| `minutes` | `[sessionId, t]` | `byTime` (`t`) | batched |
| `clips` | `id` | `bySession` (`[sessionId, start]`), `byExpiry` (`expiresAt`) | on save |
| `clipBlobs` | `id` | — | fallback only |
| `labels` | `eventId` | `byClass` (`cls`), `byVerdict` (`verdict`) | on user action |
| `tags` | `id` | — | settings screen |
| `settings` | `key` | — | settings screen |
| `logs` | `[sessionId, seq]` | — | capped ring per session |

## Records

```js
/** @typedef {{
 *   id: string,              // "ses_" + time-sortable id
 *   status: "arming"|"recording"|"closed",
 *   start: number, end: number|null,          // epoch ms (UTC)
 *   tz: string, tzOffsetMin: number,          // IANA zone and offset at start
 *   nightOf: string,                          // "YYYY-MM-DD", see "Which night"
 *   endReason: "user"|"planned"|"maxDuration"|"battery"|"storage"|"killed"|null,
 *   lastHeartbeatAt: number,
 *   configVersion: string, configHash: string, modelVersion: string,
 *   deviceRate: number, platform: { ua: string, standalone: boolean },
 *   tags: string[],                           // tag ids
 *   notes: string,                            // free text, ≤ 500 chars
 *   summary: NightSummary|null,               // computed at close (08)
 *   flags: { short?: boolean, resumed?: boolean }
 * }} SessionRecord */

/** @typedef {{ id, sessionId, start, end, cls, peakP, meanP, peakSnrDb, peakDbfs,
 *   band: "quiet"|"light"|"loud"|"veryLoud", unknownShare: number, windows: number,
 *   episodeId: string|null, clipId: string|null, suppressed: boolean,
 *   embedding64: number[]|null }} EventRecord */

/** @typedef {{ id, sessionId, start, end, events: number, regular: boolean,
 *   medianPeriodSec: number, loudSec: number }} EpisodeRecord */

/** @typedef {{ sessionId, t,       // minute start, epoch ms
 *   floorDb, leqDb, l10Db, maxDb, coveredSec, windows, windowsClassified,
 *   windowsUnknown, windowsSkipped,
 *   secondsByClass: Record<string, number>, eventsByClass: Record<string, number>,
 *   snoreBandSec: { quiet, light, loud, veryLoud },
 *   spectrum?: string }} MinuteRecord */
// spectrum (schema v2, config 1.3.0, D38): the minute's mean log-mel profile, 32 bands from
// bass to treble, each quantised to one byte over [landscape.minDb, landscape.maxDb]
// (-100..0 dB) and stored as base64 (44 characters; ~21 KB for an 8 h night). Optional:
// minutes recorded before v2 have none and the landscape shows "loudness only".

/** @typedef {{ id, sessionId, eventId, start, durationSec, bytes, format: "wav",
 *   backend: "opfs"|"idb", starred: boolean, expiresAt: number|null,
 *   cls: string, score: number, slot: "class"|"review" }} ClipRecord */
// cls, score and slot (added in M2) let the clip policy be restored after a relaunch.

/** @typedef {{ eventId, sessionId, cls, verdict: "me"|"partner"|"notThis",
 *   relabel: string|null, embedding64: number[]|null, at: number }} LabelRecord */

/** @typedef {{ id, name, kind: "factor"|"remedy", emoji?: string, archived: boolean }} TagRecord */
```

Gap records: see [04-session-states.md](04-session-states.md).

Rules:
- Times are epoch ms (UTC) everywhere. Local time is derived for display only, using the
  session's `tz`.
- Numbers are rounded at write (`dB` to 0.1, probabilities to 0.001) to keep records small.
- `embedding64` is stored rounded to 1e-3 (64 numbers), only when phase 5 is on.

## Which night

`nightOf` is the local date of the evening the night began. Computed from the start time in the
session's time zone: if the local hour is before `session.nightCutHour` (default 12), use the
previous date. A session started at 00:40 on 11 December belongs to the night of 10 December.
Several sessions can share a `nightOf` (a restart, a nap); reports group them (08).

## Write path and batching

- Repos queue events, episodes and minutes, and flush every `store.batchMs` (10 s) or at
  `store.batchMax` (200) records, in one transaction.
- Also flushed on `pagehide`, on `visibilitychange` to hidden, and in `stopping`.
- Session status, heartbeats and gaps are written immediately (they are what launch recovery
  needs).
- On write failure: retry once; then publish `store/error`. `QuotaExceededError` publishes
  `STORAGE_FULL`. Errors are never swallowed (the existing `saveSounds` does swallow them; the
  sleep repos must not).
- As built (M2, `store/batcher.js`): a record queued twice (an episode updated again) is
  written once. A failed batch goes back on the queue (capped at `store.maxQueue`, oldest
  dropped with a log entry) and is retried at the next tick; the first success after a failure
  publishes `store/ok`. Immediate writes (sessions, gaps, clips) retry once and then reject to
  their caller, which publishes `store/error` (so nothing is reported twice). Reads through the
  batched repos flush first.
- Persisted logs: entries at or above `store.logLevel`, batched, key
  `[sessionId, at × 1000 + seq mod 1000]` (time-ordered and unique across a relaunch, when the
  in-memory log restarts its seq). Retention trims each session to `store.logCapacity`.
- Reads skip records with a bad shape (`store/validate.js`) and log how many (09).

## Migrations (`store/migrations.js`)

```js
/** @type {{ version: number, up(db: IDBDatabase, tx: IDBTransaction): void,
 *            after?: (store: RecordStore) => Promise<void> }[]} */
export const MIGRATIONS = [
  /* v1: create all stores and indexes */,
  /* v2 (D38): MinuteRecord.spectrum added, optional; no store changes, nothing rewritten */
];
```

- `up` runs inside `onupgradeneeded` (schema only: stores and indexes).
- `after` runs once after open for data changes, tracked in `meta.migrationsDone`.
- Migrations are append-only and tested with a fixture database per version ([11](11-testing.md)).
- `onversionchange` in another tab: close the connection and show "Updated in another window,
  reload". A blocked upgrade shows the same message. (As built: the engine publishes a
  `session/warning` `storageUpdated` with detail `versionchange` or `blocked`.)
- As built: `schemaFromMigrations()` replays the migrations against a recording fake database,
  so the memory store always has exactly the IndexedDB schema. `meta` holds `schemaVersion` and
  `migrationsDone`.

## Retention (`store/retention.js`)

Runs at `stopped` and at app launch (idle):
1. Delete clips with `expiresAt < now` and `starred = false` (file first, then record).
2. If clip bytes > `retention.maxClipMb` (300), delete oldest unstarred clips until under.
3. Delete orphan clip files with no record, and records whose file is missing (mark event
   `clipId = null`).
4. Minutes, events, episodes, gaps, labels and sessions are kept forever unless the user deletes
   a night or all data. `retention.recordDays` (null = forever) exists for later.
5. Trim each session's persisted log to `store.logCapacity` entries (added in M2).

## Size estimates

| Data | Per night (8 h) | Per month | Per year |
|---|---|---|---|
| Minutes (480 × ~300 B) | ~150 KB | ~4.5 MB | ~55 MB |
| Events (≤ 500 × ~250 B, more with embeddings) | ≤ 125 KB | ≤ 4 MB | ≤ 45 MB |
| Gaps, episodes, session, labels | < 20 KB | < 1 MB | < 7 MB |
| Clips (≤ 30 × ≤ 320 KB) | ≤ 10 MB, typical 2–4 MB | ≤ 300 MB (cap) | capped |

Records for a year fit easily in every platform's quota; clips need the cap.

## Quota and persistence (`store/quota.js`, `platform/persistence.web.js`)

- At first install and each `checking`: call `navigator.storage.persist()` once (store the
  answer in `settings`), then `estimate()`. (As built: settings keys `storage.persistAsked`
  and `storage.persisted`; checks warn `notPersisted`, `storageLow`, `storageNoClips`; a
  database that will not open fails the checks with code `storage`.)
- `checking` warns when free space < `store.minFreeMb` (200) and disables clips for the night
  when < `store.noClipsBelowMb` (50).
- Settings show usage, quota and whether storage is persistent, with a link to export.

## Export and import (`store/exportImport.js`)

- JSON export: `{ format: "audiochi-sleep", formatVersion: 1, exportedAt, schemaVersion,
  sessions, events, episodes, gaps, minutes, labels, tags, settings }`. Streams store by store
  to avoid one giant string.
- ZIP export (phase 4): `export.json` plus `clips/<clipId>.wav`, stored uncompressed (WAV barely
  compresses), via a small store-only zip writer (`store/zip.js`).
- Delivered with the Web Share API (files) where available, else a download link.
- Import: validate `format` and `formatVersion`; run record-level migrations if older; skip
  records whose `id` already exists; report counts imported / skipped / invalid.
- As built (M2): export pages through each store in key order (`store.exportPageSize`) and is
  an async generator of string pieces. Clips are not in the JSON export, so imported events get
  `clipId: null`. Duplicates inside one file are skipped like existing ids. A newer
  `formatVersion` is refused with code `importTooNew`.
- A weekly reminder to export appears in the report footer if `storage.persisted` is false.
- As built (M4): ZIP export (`store/zipExport.js`) writes `export.json` (the JSON export plus a
  `clips` array of clip records) and `clips/<clipId>.wav` for each clip whose file exists.
  Settings has Export JSON, Export ZIP with clips, and one Import that takes either (ZIP is
  detected by its magic bytes). Clip files are written before records; events keep their clip
  links only for clips now on the device; expired unstarred clips are skipped (D47).

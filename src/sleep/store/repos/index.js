/**
 * All repos over one RecordStore, sharing one batcher (06). The supervisor, clip recorder,
 * retention and launch recovery talk to these; nothing else knows store names. `attach`
 * persists detection output from the bus; batch failures are published as "store/error".
 */
import { EVENTS } from "../../core/events";
import { storeErrorName } from "../../core/errors";
import { STORES } from "../schema";
import { schemaFromMigrations } from "../migrations";
import { createBatcher } from "../batcher";
import { createSessionsRepo } from "./sessions";
import { createGapsRepo } from "./gaps";
import { createBatchedRepo } from "./batched";
import { createLogsRepo } from "./logs";
import { createClipsRepo } from "./clips";
import { createSettingsRepo } from "./settings";
import { createLabelsRepo } from "./labels";
import { createTagsRepo } from "./tags";

/**
 * @param {{ recordStore: any, clock: any, config: any, bus: any, log?: any }} deps
 */
export function createRepos({ recordStore, clock, config, bus, log }) {
  const schema = schemaFromMigrations();
  const keyPaths = Object.fromEntries(Object.entries(schema).map(([n, d]) => [n, d.keyPath]));
  const batcher = createBatcher({
    recordStore,
    clock,
    config,
    keyPaths,
    log,
    onError: (err, stores) => {
      log?.error("store", `batch write failed: ${err?.message}`);
      bus.emit(EVENTS.STORE_ERROR, {
        op: "batch",
        store: stores.join(","),
        error: storeErrorName(err),
      });
    },
    onRecovered: () => bus.emit(EVENTS.STORE_OK, { op: "batch" }),
  });
  const batched = (store) => createBatchedRepo({ store, recordStore, batcher, log });
  const repos = {
    recordStore,
    batcher,
    sessions: createSessionsRepo({ recordStore, log }),
    gaps: createGapsRepo({ recordStore, log }),
    events: batched(STORES.EVENTS),
    episodes: batched(STORES.EPISODES),
    minutes: batched(STORES.MINUTES),
    logs: createLogsRepo({ recordStore, batcher, config }),
    clips: createClipsRepo({ recordStore }),
    settings: createSettingsRepo({ recordStore }),
    labels: createLabelsRepo({ recordStore, log }),
    flush: () => batcher.flush(),
    /** Persist detection output published on the bus. @returns {() => void} detach */
    attach(b = bus) {
      const offs = [
        b.on(EVENTS.EVENT_CLOSED, (e) => repos.events.add(e)),
        b.on(EVENTS.EPISODE_UPDATED, (e) => repos.episodes.add(e)),
        b.on(EVENTS.MINUTE_CLOSED, (m) => repos.minutes.add(m)),
      ];
      return () => offs.forEach((off) => off());
    },
    /** Every record of every session (debug page, simulated nights). */
    async snapshot() {
      await batcher.flush();
      const sessions = await repos.sessions.list({ reverse: false });
      const per = async (fn) => (await Promise.all(sessions.map((s) => fn(s.id)))).flat();
      return {
        sessions,
        events: await per(repos.events.bySession),
        episodes: await per(repos.episodes.bySession),
        gaps: await per(repos.gaps.bySession),
        minutes: await per(repos.minutes.bySession),
        clips: await per(repos.clips.bySession),
      };
    },
    dispose: () => batcher.stop(),
  };
  repos.tags = createTagsRepo({ recordStore, settings: repos.settings, log });
  return repos;
}

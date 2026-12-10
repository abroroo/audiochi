/**
 * In-memory store for M1 (simulated nights and the debug page). It implements only what the
 * supervisor needs (sessions + gaps, written immediately) and collects bus records (events,
 * episodes, minutes). M2 replaces it with IndexedDB repos behind the same shape.
 */
import { EVENTS } from "../core/events";

/** @returns {{ sessions: any, gaps: any, attach(bus: any): () => void, snapshot(): object }} */
export function createMemoryStore() {
  const sessions = new Map();
  const gaps = new Map();
  const events = [];
  const episodes = new Map();
  const minutes = [];

  return {
    sessions: {
      async create(rec) {
        sessions.set(rec.id, { ...rec });
      },
      async update(id, patch) {
        const cur = sessions.get(id);
        if (!cur) throw new Error(`no session ${id}`);
        sessions.set(id, { ...cur, ...patch });
      },
      async remove(id) {
        sessions.delete(id);
      },
      async get(id) {
        return sessions.get(id);
      },
    },
    gaps: {
      put(gap) {
        gaps.set(gap.id, { ...gap });
      },
    },
    /** Collect detection output from the bus. */
    attach(bus) {
      const offs = [
        bus.on(EVENTS.EVENT_CLOSED, (e) => events.push(e)),
        bus.on(EVENTS.EPISODE_UPDATED, (e) => episodes.set(e.id, e)),
        bus.on(EVENTS.MINUTE_CLOSED, (m) => minutes.push(m)),
      ];
      return () => offs.forEach((off) => off());
    },
    snapshot: () => ({
      sessions: [...sessions.values()],
      gaps: [...gaps.values()].sort((a, b) => a.start - b.start),
      events: [...events],
      episodes: [...episodes.values()],
      minutes: [...minutes],
    }),
  };
}

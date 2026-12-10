/**
 * The event half of the pipeline: hysteresis winners → events → snore episodes, with ids,
 * session ids and bus events. Keeps pipeline.js about audio and ordering only.
 */
import { EVENTS } from "../core/events";
import { ID_PREFIXES } from "../core/ids";
import { createEventBuilder } from "./eventBuilder";
import { createEpisodes } from "./episodes";

const round = (x, step) => (Number.isFinite(x) ? Math.round(x / step) * step : x);

/**
 * @param {{ config: any, bus: any, ids: any, sessionId: string,
 *   onsetLog: { between(a: number, b: number): number[] },
 *   aggregator: { pushEventOpen(cls: string, at: number): void } }} deps
 */
export function createEventStage({ config, bus, ids, sessionId, onsetLog, aggregator }) {
  const builder = createEventBuilder(config);
  const episodes = createEpisodes(config);
  let openId = null;
  let episodeId = null;
  let consumed = -Infinity; // onsets up to here were already given to episodes
  const counts = { events: 0, episodes: 0 };

  function emitEpisode(ep) {
    bus.emit(EVENTS.EPISODE_UPDATED, { id: episodeId, sessionId, ...ep });
  }

  function finish(e) {
    const record = {
      id: openId || ids.next(ID_PREFIXES.event),
      sessionId,
      start: e.start,
      end: e.end,
      cls: e.cls,
      peakP: round(e.peakP, 0.001),
      meanP: round(e.meanP, 0.001),
      peakSnrDb: round(e.peakSnrDb, 0.1),
      peakDbfs: round(e.peakDbfs, 0.1),
      band: e.band,
      unknownShare: round(e.unknownShare, 0.001),
      windows: e.windows,
      episodeId: null,
      clipId: null,
      suppressed: false,
      embedding64: null,
    };
    openId = null;
    if (e.cls === "snore" && episodes.endEvent(e, record.id)) {
      record.episodeId = episodeId;
      emitEpisode(episodes.current());
    }
    counts.events++;
    bus.emit(EVENTS.EVENT_CLOSED, record);
  }

  function handle({ opened, closed }) {
    closed.forEach(finish);
    if (opened) {
      openId = ids.next(ID_PREFIXES.event);
      aggregator.pushEventOpen(opened.cls, opened.start);
      bus.emit(EVENTS.EVENT_OPENED, { id: openId, sessionId, ...opened, end: null });
    }
  }

  function closeEpisode() {
    const ep = episodes.flush();
    if (ep) emitEpisode(ep);
  }

  return {
    /** @param {import("./eventBuilder").WindowIn} w */
    push(w) {
      handle(builder.push(w));
      if (w.cls === "snore") {
        const times = onsetLog
          .between(Math.max(consumed, w.start), w.end)
          .filter((t) => t > consumed);
        if (episodes.addOnsets(times, openId)) {
          episodeId = ids.next(ID_PREFIXES.episode);
          counts.episodes++;
          emitEpisode(episodes.current());
        }
        episodes.touch(w.end);
      }
      consumed = Math.max(consumed, w.end);
      const ep = episodes.tick(w.end);
      if (ep) emitEpisode(ep);
    },
    /**
     * Close the open event at `at` (last good frame). Episodes stay open across short gaps
     * unless `final` (session end).
     */
    flush(at, { final = false } = {}) {
      builder.flush(at).forEach(finish);
      if (final) closeEpisode();
    },
    stats: () => ({ ...counts, ...builder.stats() }),
  };
}

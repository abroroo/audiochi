/**
 * Keeps short WAV clips of events (05, "Clips"). On event/opened it starts a clip with pre-roll
 * from the clip ring; on event/closed the policy decides keep or skip before any bytes exist;
 * kept clips are encoded, written to the ClipStore, recorded, and linked from the event. A
 * replaced clip's file and record are deleted. Failures publish store/error (a full disk turns
 * clips off for the night through the supervisor) and are never swallowed.
 */
import { EVENTS } from "../core/events";
import { ID_PREFIXES } from "../core/ids";
import { storeErrorName } from "../core/errors";
import { createClipCapture } from "./clipCapture";
import { createClipPolicy } from "./policy";
import { encodeWav } from "./wav";

const DAY = 86400e3;

/**
 * @param {{ bus: any, config: any, ids: any, sessionId: string, clipStore: any,
 *   repos: { clips: any, events: any }, isDisabled: () => boolean, log?: any,
 *   policy?: ReturnType<typeof createClipPolicy> }} deps
 */
export function createClipRecorder(deps) {
  const { bus, config, ids, sessionId, clipStore, repos, log } = deps;
  const c = config.clips;
  const capture = createClipCapture(config);
  const policy = deps.policy || createClipPolicy(config);
  const writes = new Set();
  let openId = null;
  let pending = null; // { event, decision }

  const skip = (eventId, reason) => bus.emit(EVENTS.CLIP_SKIPPED, { eventId, reason });

  function fail(op, err) {
    log?.error("clips", `${op}: ${err?.message}`);
    bus.emit(EVENTS.STORE_ERROR, { op, store: "clips", error: storeErrorName(err) });
  }

  async function removeClip(k) {
    await clipStore.remove(k.clipId);
    await repos.clips.remove(k.clipId);
    await repos.events.patch(k.eventId, { clipId: null });
  }

  async function save(event, decision, clip) {
    const clipId = decision.entry.clipId;
    const bytes = encodeWav(clip.pcm, config.capture.modelRate);
    try {
      await clipStore.write(clipId, bytes);
      await repos.clips.put({
        id: clipId,
        sessionId,
        eventId: event.id,
        start: Math.round(clip.startAt),
        durationSec: Math.round(clip.durationSec * 1000) / 1000,
        bytes: bytes.byteLength,
        format: c.format,
        backend: await clipStore.backend(),
        starred: false,
        expiresAt: Math.round(clip.startAt + config.retention.clipDays * DAY),
        cls: event.cls,
        score: Math.round(decision.entry.score * 1000) / 1000,
        slot: decision.entry.slot,
      });
      await repos.events.patch(event.id, { clipId });
      bus.emit(EVENTS.CLIP_SAVED, { eventId: event.id, clipId });
    } catch (err) {
      policy.undo(decision);
      await clipStore.remove(clipId).catch(() => {});
      fail("clip", err);
      return skip(event.id, "error");
    }
    if (decision.replaces) await removeClip(decision.replaces).catch((e) => fail("clipReplace", e));
  }

  function settle(force) {
    if (!pending || !(force || capture.ready())) return;
    const { event, decision } = pending;
    pending = null;
    const clip = capture.take(force);
    if (!clip) {
      policy.undo(decision);
      return skip(event.id, "noAudio");
    }
    const p = save(event, decision, clip).finally(() => writes.delete(p));
    writes.add(p);
  }

  function onOpened(e) {
    if (e.sessionId !== sessionId) return;
    settle(true); // a clip still waiting for post-roll is cut now
    openId = capture.begin(e.start - c.preRollSec * 1000) ? e.id : null;
  }

  function onClosed(e) {
    if (e.sessionId !== sessionId) return;
    if (e.id !== openId) return skip(e.id, "noAudio");
    openId = null;
    if (deps.isDisabled()) return capture.cancel(), skip(e.id, "disabled");
    const decision = policy.decide(e, ids.next(ID_PREFIXES.clip));
    if (!decision.keep) return capture.cancel(), skip(e.id, decision.reason);
    capture.end(e.end + c.postRollSec * 1000);
    pending = { event: e, decision };
    settle(false);
  }

  const offs = [bus.on(EVENTS.EVENT_OPENED, onOpened), bus.on(EVENTS.EVENT_CLOSED, onClosed)];

  return {
    /** Restore the policy from clips already kept this session (after a relaunch). */
    async init() {
      policy.seed(await repos.clips.bySession(sessionId));
    },
    /** @param {Float32Array} pcm @param {number} at block end time */
    pushBlock(pcm, at) {
      capture.push(pcm, at);
      settle(false);
    },
    /** Audio stopped (pause, interruption, stop): cut a waiting clip with what exists. */
    flush: () => settle(true),
    /** Wait for clip writes in flight. */
    idle: () => Promise.all([...writes]),
    async dispose() {
      settle(true);
      offs.forEach((off) => off());
      await Promise.all([...writes]);
    },
  };
}

/**
 * A realistic recorded night as records (Berlin, night of 2026-12-10, 23:00–07:00): a snore
 * episode around 01:20, coughs, a little talk, a 3-minute phone-call gap at 02:00, and clips
 * for some events. Used by analytics, services, view and component tests.
 */
import { createMemoryRecordStore } from "../store/memoryStore";
import { createRepos } from "../store/repos";
import { createBus } from "../core/bus";
import { createFakeClock } from "../core/clock";
import { makeConfig } from "../core/config";
import { encodeSpectrum } from "../analytics/spectrum";

/** A plausible mel profile in dB (bass-heavy room noise; snoring lifts the low bands). */
export function fixtureSpectrum(loud = 0) {
  const db = Array.from(
    { length: 32 },
    (_, b) => -70 - b * 0.8 + loud * Math.max(0, 1 - b / 12) * 30,
  );
  return encodeSpectrum(db, { minDb: -100, maxDb: 0 });
}

export const MIN = 60000;
export const H = 60 * MIN;
export const T0 = Date.UTC(2026, 11, 10, 22, 0); // 23:00 Berlin
export const SID = "ses_a";

/** @param {{ hours?: number, gapAt?: number|null, snore?: boolean, id?: string,
 *   start?: number, events?: boolean, spectrum?: boolean, nightOf?: string, gapMin?: number,
 *   episodes?: { at: number, n: number }[], tags?: string[], configHash?: string }} [o]
 *   spectrum: false for a night recorded before landscapes (D38); episodes: snore episodes
 *   (offset from start, n one-minute snore events of 30 s each; default one of 20 at 01:20) */
export function nightRecords(o = {}) {
  const { hours = 8, gapAt = 3 * H, snore = true, id = SID, start = T0, events: ev = true } = o;
  const { gapMin = 3, episodes: plan = [{ at: 2 * H + 20 * MIN, n: 20 }] } = o;
  const withSpectrum = o.spectrum !== false;
  const snoring = (t) =>
    snore && ev && plan.some((p) => t >= start + p.at && t < start + p.at + p.n * MIN);
  const end = start + hours * H;
  const session = {
    id,
    status: "closed",
    start,
    end,
    tz: "Europe/Berlin",
    nightOf: o.nightOf || "2026-12-10",
    endReason: "user",
    lastHeartbeatAt: end,
    configVersion: "1.2.0",
    configHash: o.configHash || "abc",
    tags: o.tags || [],
    notes: "",
    summary: null,
    flags: {},
  };
  const gaps =
    gapAt === null
      ? []
      : [
          {
            id: `gap_${id}`,
            sessionId: id,
            start: start + gapAt,
            end: start + gapAt + gapMin * MIN,
            cause: "muted",
          },
        ];
  const inGap = (t) => gaps.some((g) => t >= g.start && t < g.end);
  const minutes = [];
  for (let t = start; t < end; t += MIN) {
    if (inGap(t)) continue;
    minutes.push({
      sessionId: id,
      t,
      floorDb: -55 + (t % 3),
      coveredSec: 60,
      windows: 60,
      windowsClassified: 10,
      windowsUnknown: 1,
      windowsSkipped: 0,
      secondsByClass: {},
      eventsByClass: {},
      snoreBandSec: { quiet: 0, light: 0, loud: 0, veryLoud: 0 },
      ...(withSpectrum ? { spectrum: fixtureSpectrum(snoring(t) ? 1 : 0) } : {}),
    });
  }
  const events = [];
  const episodes = [];
  const e = (n, cls, at, sec, extra = {}) =>
    events.push({
      id: `evt_${id}_${n}`,
      sessionId: id,
      start: at,
      end: at + sec * 1000,
      cls,
      band: "light",
      episodeId: null,
      clipId: null,
      suppressed: false,
      meanP: 0.8,
      ...extra,
    });
  if (ev && snore) {
    plan.forEach((p, j) => {
      const s0 = start + p.at; // 01:20 for the default episode
      const epi = j ? `epi_${id}_${j}` : `epi_${id}`;
      episodes.push({
        id: epi,
        sessionId: id,
        start: s0,
        end: s0 + p.n * MIN,
        events: p.n,
        regular: true,
      });
      for (let i = 0; i < p.n; i++) {
        if (inGap(s0 + i * MIN)) continue;
        e(j ? `s${j}_${i}` : `s${i}`, "snore", s0 + i * MIN, 30, {
          episodeId: epi,
          band: i % 2 ? "loud" : "light",
        });
      }
    });
    e("lone", "snore", start + 5 * H, 10); // outside an episode: not counted (D10)
  }
  if (ev) {
    e("c1", "cough", start + 4 * H, 1, { clipId: `clp_${id}_c1` });
    e("c2", "cough", start + 4 * H + 30000, 1);
    e("t1", "talk", start + 6 * H, 60, { clipId: `clp_${id}_t1` });
    const s0 = events.find((x) => x.id === `evt_${id}_s0`);
    if (s0) s0.clipId = `clp_${id}_s0`;
  }
  const clips = events
    .filter((x) => x.clipId)
    .map((x) => ({
      id: x.clipId,
      sessionId: id,
      eventId: x.id,
      start: x.start - 2000,
      durationSec: 5,
      bytes: 160000,
      format: "wav",
      backend: "idb",
      starred: false,
      expiresAt: x.start + 30 * 24 * H,
      cls: x.cls,
      score: 1,
      slot: "class",
    }));
  return { session, minutes, events, episodes, gaps, clips };
}

/** Repos over a memory store holding the given nights' records. */
export async function seededRepos(nights = [nightRecords()]) {
  const recordStore = createMemoryRecordStore();
  await recordStore.open();
  const config = makeConfig();
  const clock = createFakeClock({ now: T0 + 9 * H });
  const repos = createRepos({ recordStore, clock, config, bus: createBus() });
  for (const n of nights) {
    await recordStore.put("sessions", n.session);
    await recordStore.putMany("minutes", n.minutes);
    await recordStore.putMany("events", n.events);
    await recordStore.putMany("episodes", n.episodes);
    await recordStore.putMany("gaps", n.gaps);
    await recordStore.putMany("clips", n.clips);
    if (n.labels) await recordStore.putMany("labels", n.labels);
  }
  return { recordStore, repos, config, clock };
}

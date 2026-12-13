"use client";
/**
 * One night's report (07 "Night report"): loading, ready, missing or error; the clip list
 * with filters; labels, star, delete, tags and notes, each written then reloaded.
 */
import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { CLIP_PAGE, nightViews, parseNightId, personError } from "../../sleep/view";
import useSleepEngine from "./useSleepEngine";
import useSessionState from "./useSessionState";
import useBanners from "./useBanners";

/** @param {string|null} rawId the ?id= value */
export default function useNightReport(rawId) {
  const router = useRouter();
  const id = parseNightId(rawId);
  const { engine, launch } = useSleepEngine();
  const st = useSessionState(engine);
  const shell = useBanners({ engine, launch, st });
  const [state, setState] = useState({ status: "loading", night: null, error: null });
  const [list, setList] = useState({
    filter: "all",
    review: false,
    withoutClips: false,
    limit: CLIP_PAGE,
  });
  const [tags, setTags] = useState([]);
  const [personErr, setPersonErr] = useState(null);

  const load = useCallback(async () => {
    if (!engine) return;
    if (!id) return setState({ status: "missing", night: null, error: null });
    try {
      const night = await engine.reports.night(id);
      setState({ status: night ? "ready" : "missing", night, error: null });
    } catch (err) {
      setState({ status: "error", night: null, error: err?.message || String(err) });
    }
  }, [engine, id]);

  useEffect(() => {
    load();
    engine?.tags.list().then(setTags, () => setTags([]));
  }, [engine, load]);

  const night = state.night;
  const views = useMemo(
    () => (night ? nightViews(night, { list, config: engine.config }) : null),
    [night, list, engine],
  );

  const write =
    (fn) =>
    async (...args) => {
      await fn(...args);
      await load();
    };
  return {
    ...shell,
    status: state.status,
    error: state.error,
    views,
    list,
    // a new filter starts again at the first page
    setList: (patch) =>
      setList((l) => ({ ...l, limit: "limit" in patch ? l.limit : CLIP_PAGE, ...patch })),
    tags: tags.filter((t) => !t.archived || night?.tags.includes(t.id)),
    nightTags: night?.tags ?? [],
    notes: night?.notes ?? "",
    retry: load,
    exportData: () => engine.data.exportFile(),
    label: write((row, verdict, relabel, personId) =>
      engine.night.label(row.event, verdict, relabel, personId),
    ),
    people: night?.people ?? [],
    personError: personErr,
    /** Add someone from a clip and label the clip with them (D51); true when it worked. */
    async labelNewPerson(row, person) {
      try {
        const p = await engine.people.add(person);
        await engine.night.label(row.event, "partner", null, p.id);
        setPersonErr(null);
        await load();
        return true;
      } catch (err) {
        setPersonErr(personError(err));
        return false;
      }
    },
    unlabel: write((row) => engine.night.unlabel(row.id)),
    star: write((row) => engine.clips.star(row.clipId, !row.starred)),
    removeClip: write((row) => engine.clips.remove(row.clipId)),
    toggleTag: write((tagId) => {
      const cur = night.tags;
      const next = cur.includes(tagId) ? cur.filter((t) => t !== tagId) : [...cur, tagId];
      return engine.night.setTags(id, next);
    }),
    saveNotes: write((text) => engine.night.setNotes(id, text)),
    deleteNight: async () => {
      await engine.data.deleteNight(id);
      router.push("/sleep");
    },
    share: engine?.share ?? null,
    night,
    platform: engine?.platform ?? null,
    openWrapped: () => {
      engine?.wrapped.unlock();
      router.push(`/sleep/wrapped?night=${id}`);
    },
    clipUrl: (clipId) => engine.clips.url(clipId),
    revokeUrl: (url) => engine.platform.objectUrl.revoke(url),
  };
}

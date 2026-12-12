"use client";
/** Settings › Tags (07 "Settings"): add, rename, archive and restore night tags. */
import { useCallback, useEffect, useState } from "react";
import { TAG_INPUT_MAX, tagError, tagRows } from "../../sleep/view";
import useSleepEngine from "./useSleepEngine";

export default function useTagsManager() {
  const { engine } = useSleepEngine();
  const [tags, setTags] = useState(null);
  const [status, setStatus] = useState(null);

  const refresh = useCallback(async () => {
    if (!engine) return;
    setTags(tagRows(await engine.tags.list()));
  }, [engine]);

  useEffect(() => {
    refresh().catch((e) => setStatus({ text: tagError(e), tone: "bad" }));
  }, [refresh]);

  /** Wraps an action: reloads the list, reports in words, resolves true when it worked. */
  const run =
    (fn, done) =>
    async (...args) => {
      try {
        await fn(...args);
        await refresh();
        setStatus({ text: done(...args), tone: "ok" });
        return true;
      } catch (e) {
        setStatus({ text: tagError(e), tone: "bad" });
        return false;
      }
    };
  return {
    tags,
    status,
    max: TAG_INPUT_MAX,
    add: run(
      (name) => engine.tags.add(name),
      (name) => `Added “${name.trim()}”.`,
    ),
    rename: run(
      (id, name) => engine.tags.rename(id, name),
      (_, name) => `Renamed to “${name.trim()}”.`,
    ),
    archive: run(
      (id) => engine.tags.archive(id, true),
      () => "Archived: hidden when you start a night, kept on old nights.",
    ),
    restore: run(
      (id) => engine.tags.archive(id, false),
      () => "Restored.",
    ),
  };
}

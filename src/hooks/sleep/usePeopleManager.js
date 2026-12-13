"use client";
/** Settings › People in the room (D51): add, edit and remove the people clips can name. */
import { useCallback, useEffect, useState } from "react";
import { peopleRows, personError, removeQuestion } from "../../sleep/view";
import useSleepEngine from "./useSleepEngine";

export default function usePeopleManager() {
  const { engine } = useSleepEngine();
  const [people, setPeople] = useState(null);
  const [status, setStatus] = useState(null);
  const [removing, setRemoving] = useState(null); // { id, question }

  const refresh = useCallback(async () => {
    if (!engine) return;
    setPeople(peopleRows(await engine.people.list()));
  }, [engine]);

  useEffect(() => {
    refresh().catch((e) => setStatus({ text: personError(e), tone: "bad" }));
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
        setStatus({ text: personError(e), tone: "bad" });
        return false;
      }
    };
  return {
    people,
    status,
    removing,
    add: run(
      (p) => engine.people.add(p),
      (p) => `Added ${p.name}.`,
    ),
    update: run(
      (id, p) => engine.people.update(id, p),
      (_, p) => `Saved ${p.name}.`,
    ),
    /** First tap asks (with how many labels go), the second removes. */
    async askRemove(id) {
      const p = people?.find((x) => x.id === id);
      if (!p) return;
      const n = await engine.people.labelCount(id).catch(() => 0);
      setRemoving({ id, question: removeQuestion(p.name, n) });
    },
    cancelRemove: () => setRemoving(null),
    remove: run(
      async (id) => {
        await engine.people.remove(id);
        setRemoving(null);
      },
      () => "Removed.",
    ),
  };
}

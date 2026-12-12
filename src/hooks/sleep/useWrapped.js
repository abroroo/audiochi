"use client";
/**
 * The wrapped story's data (07 "Wrapped", D36): one night (?night=) or the week ending on a
 * night (?week=), built into slides and layouts by the pure view layer.
 */
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  nightWrapped,
  parseNightId,
  slideLayout,
  weekNights,
  weekWrapped,
} from "../../sleep/view";
import useSleepEngine from "./useSleepEngine";
import useLandscapeArt from "./useLandscapeArt";

async function loadStory(engine, kind, id) {
  const recent = await engine.reports.recent(14);
  if (kind === "week") {
    const nights = await Promise.all(
      weekNights(recent, id).map((n) => engine.reports.night(n.nightOf)),
    );
    return weekWrapped({ nights: nights.filter(Boolean) });
  }
  const night = await engine.reports.night(id);
  return night ? nightWrapped({ night, history: recent }) : null;
}

/** @param {{ night?: string|null, week?: string|null }} q the page's query */
export default function useWrapped(q) {
  const router = useRouter();
  const { engine } = useSleepEngine();
  const kind = q.week ? "week" : "night";
  const id = parseNightId(q.week || q.night);
  const [s, setS] = useState({ status: "loading", story: null });

  useEffect(() => {
    if (!engine) return undefined;
    if (!id) {
      setS({ status: "missing", story: null });
      return undefined;
    }
    let live = true;
    loadStory(engine, kind, id).then(
      (story) => live && setS({ status: story ? "ready" : "missing", story }),
      () => live && setS({ status: "error", story: null }),
    );
    return () => {
      live = false;
    };
  }, [engine, kind, id]);

  const layouts = useMemo(() => s.story?.slides.map((x) => slideLayout(x)) ?? [], [s.story]);
  const art = useLandscapeArt(engine, s.story?.grid ?? null);
  return {
    ...s,
    kind,
    layouts,
    api: engine?.wrapped ?? null,
    draw: engine?.platform.drawSlide ?? null,
    art,
    close: () => (window.history.length > 1 ? router.back() : router.push("/sleep")),
  };
}

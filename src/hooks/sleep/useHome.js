"use client";
/**
 * The /sleep home (07 "Home"): checks, start with tags, resume offer, recent nights; sends a
 * first-time visitor to onboarding and opens the report when a night is saved.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  heroView,
  homeLayout,
  homeView,
  nightCards,
  nightStrip,
  scoreboardView,
  weekWrappedEnd,
  whoView,
} from "../../sleep/view";
import useSleepEngine from "./useSleepEngine";
import useSessionState from "./useSessionState";
import useBanners from "./useBanners";

const zone = () => Intl.DateTimeFormat().resolvedOptions().timeZone;
/** Last night's date on this device ("YYYY-MM-DD"): the strip ends there at the earliest. */
const lastNight = () =>
  new Intl.DateTimeFormat("en-CA", { timeZone: zone() }).format(new Date(Date.now() - 864e5));
const STRIP_NIGHTS = 7; // 7 bars keep every bar ≥ 44 px wide at 360 px (D35)

export default function useHome() {
  const router = useRouter();
  const { engine, launch } = useSleepEngine();
  const st = useSessionState(engine);
  const shell = useBanners({ engine, launch, st });
  const [nights, setNights] = useState(null);
  const [records, setRecords] = useState(null); // { hero, strip } once nights exist
  const [score, setScore] = useState(null);
  const [tags, setTags] = useState([]);
  const [picked, setPicked] = useState([]);
  const [offerDismissed, setOfferDismissed] = useState(false);
  const prev = useRef(st.name);

  const loadNights = useCallback(() => {
    engine?.reports.recent(STRIP_NIGHTS).then(
      async (r) => {
        const strip = nightStrip(r, { endNightOf: lastNight(), days: STRIP_NIGHTS });
        const night = r[0] ? await engine.reports.night(r[0].nightOf).catch(() => null) : null;
        const week = weekWrappedEnd(r, lastNight());
        const hero = r[0] && heroView(r[0], night && whoView(night));
        setRecords(r[0] ? { hero, strip, nightOf: r[0].nightOf, week } : null);
        setNights(nightCards(r));
      },
      () => setNights([]),
    );
    engine?.scoreboard.snoreLabels(7).then(
      (labels) => setScore(scoreboardView(labels)),
      () => setScore(null),
    );
  }, [engine]);

  useEffect(() => {
    if (launch.status !== "done" || !engine) return;
    if (launch.prefs && !launch.prefs.onboarded) router.replace("/sleep/onboarding");
    loadNights();
    engine.tags.list().then(
      (t) => setTags(t.filter((x) => !x.archived)),
      () => setTags([]),
    );
  }, [launch, engine, router, loadNights]);

  useEffect(() => {
    const was = prev.current;
    prev.current = st.name;
    if (was === "stopping" && st.name === "stopped" && st.nightOf) {
      router.push(`/sleep/night?id=${st.nightOf}`);
    }
  }, [st.name, st.nightOf, router]);

  const vm = homeView({ launch, st, tz: zone(), offerDismissed, os: engine?.platform.os() });
  const sup = engine?.supervisor;
  return {
    vm,
    st,
    ...shell,
    nights,
    layout: homeLayout(vm, nights),
    records,
    score,
    tags,
    picked,
    toggleTag: (id) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id])),
    check: () => sup?.check(),
    start: () => sup?.start({ tags: picked }),
    cancel: () => {
      setPicked([]);
      sup?.check();
    },
    continueNight: () => {
      setOfferDismissed(true);
      engine?.continueNight(vm.offer?.sessionId).catch(() => sup?.check());
    },
    showOfferReport: () => {
      setOfferDismissed(true);
      router.push(`/sleep/night?id=${vm.offer?.nightOf}`);
    },
    dismissOffer: () => setOfferDismissed(true),
    /** Open a wrapped story; the tap also unlocks its sound (iOS). */
    openWrapped: (kind, id) => {
      engine?.wrapped.unlock();
      router.push(`/sleep/wrapped?${kind}=${id}`);
    },
    reload: () => window.location.reload(),
  };
}

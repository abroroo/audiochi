"use client";
/**
 * First run (07 "Onboarding"): steps from the pure flow, the install prompt, the microphone
 * request after its explanation, and the someone-else answer (which sets talk clips), with
 * their name when given (D51).
 */
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { afterPermission, firstStep, nextStep, prevStep } from "../../sleep/view";
import useSleepEngine from "./useSleepEngine";
import { getLaunch, patchLaunch } from "./engineStore";

export default function useOnboarding() {
  const router = useRouter();
  const { engine } = useSleepEngine();
  const [step, setStep] = useState(null);
  const [canInstall, setCanInstall] = useState(false);
  const [partner, setPartner] = useState(null);
  const [roommate, setRoommate] = useState(null); // { name, relation } or null
  const [keepTalk, setKeepTalk] = useState(true);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!engine) return undefined;
    const p = engine.platform;
    setStep((s) => s ?? firstStep(p.capabilities));
    setCanInstall(p.install.available());
    engine.prefs.load().then(
      (x) => setKeepTalk(!!x.keepTalk),
      () => {},
    );
    return p.install.onChange(setCanInstall);
  }, [engine]);

  const p = engine?.platform;
  return {
    ready: !!engine && !!step,
    step,
    os: p?.os() ?? "other",
    standalone: !!p?.capabilities.has.standalone,
    missing: p?.capabilities.missing ?? [],
    canInstall,
    partner,
    roommate,
    setRoommate,
    keepTalk,
    busy,
    setPartner,
    setKeepTalk,
    next: () => setStep((s) => nextStep(s)),
    // never trap anyone on the install step (D34): move on, whatever detection said
    alreadyInstalled: () => setStep("about"),
    back: () => setStep((s) => prevStep(s) ?? s),
    install: async () => {
      const r = await p.install.prompt();
      if (r === "accepted") setStep("about");
    },
    askMic: async () => {
      setBusy(true);
      const r = await p.requestMic();
      setBusy(false);
      setStep(afterPermission(r));
    },
    finish: async () => {
      await engine.prefs.set("partner", partner);
      // a name is optional; a bad one is skipped here and can be added in Settings
      if (partner && roommate?.name) await engine.people.add(roommate).catch(() => null);
      await engine.prefs.set("keepTalk", keepTalk);
      const prefs = await engine.prefs.set("onboarded", true);
      patchLaunch({ prefs: { ...getLaunch().prefs, ...prefs } });
      router.replace("/sleep");
    },
  };
}

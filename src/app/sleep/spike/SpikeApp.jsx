"use client";
// Switches between the start screen, the black night screen and the morning report.
import useSpike from "./useSpike";
import StartView from "./StartView";
import NightView from "./NightView";
import MorningView from "./MorningView";

export default function SpikeApp() {
  const spike = useSpike();
  if (spike.view === "night") return <NightView status={spike.status} onStop={spike.stop} />;
  return (
    <main className="min-h-screen bg-black text-neutral-300">
      <div className="mx-auto max-w-xl px-4 py-6">
        {spike.view === "loading" && <p className="text-neutral-500">Opening log…</p>}
        {spike.view === "start" && <StartView spike={spike} />}
        {spike.view === "morning" && <MorningView spike={spike} />}
      </div>
    </main>
  );
}

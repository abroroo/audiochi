/**
 * The landing page at "/": what audiochi is (a sleep sound logger), a live demo of the Night
 * landscape, the features as they really look (frames drawn by the app's own renderers from a
 * demo night), how it works, privacy, install help and the wellness note. Server-rendered; the
 * only client islands are the 3D demo and the Who-snored block.
 */
import Link from "next/link";
import SiteNav from "../SiteNav";
import WhoSnored from "../sleep/WhoSnored";
import { PLATFORM_HELP, whoView } from "../../sleep/view";
import DemoLandscape from "./DemoLandscape";
import { demoNight } from "./demoNight";
import { Feature, Phone, Section } from "./parts";

// .btn is unlayered CSS, so its colours need ! to give way to the accent fill
const CTA =
  "btn !min-h-[48px] !px-5 !text-sm !font-semibold !border-[var(--accent)] !bg-[var(--accent)] " +
  "!text-[#140a02] hover:!bg-[#fdba74]";
const CTA2 = "btn !min-h-[48px] !px-5 !text-sm";

const STEPS = [
  ["Phone by the bed", "On the nightstand, plugged in, about a metre from your pillow."],
  [
    "A small model listens",
    "Every second it looks at the last two seconds of sound and sorts it: snore, cough, " +
      "talk or something else. Quiet moments are skipped. It all runs on the phone.",
  ],
  [
    "Your night in the morning",
    "Times and counts, the whole night as a landscape, and a few short clips to listen to.",
  ],
];

const PRIVACY = [
  ["On the device", "Sound is analysed on your phone. Nothing is uploaded, ever."],
  ["No account", "No sign-up, no email. Open it and press start."],
  [
    "Yours to keep or delete",
    "Export everything as a file any time. Delete a clip, a night or all of it. Clips " +
      "expire after 30 days unless you star them.",
  ],
];

// the app's own Android steps start with "Tap Install below", which only fits its install screen
const ANDROID_STEPS = [
  "Open Chrome's menu (⋮).",
  "Choose Install app or Add to Home screen.",
  "Open Sleep from the home screen.",
];

export default function Landing() {
  const who = whoView(demoNight());
  return (
    <div className="min-h-dvh text-[#e9e6f0]">
      <SiteNav current="/" />
      <main className="mx-auto flex w-full max-w-5xl flex-col gap-16 px-4 pb-16 pt-8 sm:gap-24 sm:pt-14">
        <section
          aria-labelledby="hero-h"
          className="grid items-center gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] lg:gap-12"
        >
          <div className="flex flex-col gap-5">
            <p className="panel-label">Sleep sound logger · on-device</p>
            <h1 id="hero-h" className="text-4xl font-bold leading-[1.05] tracking-tight sm:text-6xl">
              See and hear your night.
            </h1>
            <p className="max-w-md text-lg leading-snug text-white/75">
              Snoring, coughs and sleep talk, logged on your phone. Nothing leaves it.
            </p>
            <div className="flex flex-wrap gap-3">
              <Link href="/sleep" className={CTA}>
                Start tonight
              </Link>
              <Link href="/lab" className={CTA2}>
                Open the sound lab
              </Link>
            </div>
            <p className="font-mono text-[11px] text-white/45">
              No account · no app store · runs in your phone&apos;s browser
            </p>
          </div>
          <DemoLandscape />
        </section>

        <Section id="features" label="In the morning" title="What a night looks like">
          <div className="grid gap-4 md:grid-cols-2">
            <Feature
              title="Your night, wrapped"
              text="A short story of the night: the landscape, the loudest moment, who snored and a sleep persona. Save it as a video."
              href="/sleep/wrapped"
            >
              <div className="flex justify-center gap-3">
                <Phone src="/landing/wrapped-landscape.jpg" alt="Wrapped slide: your night as a mountain range" />
                <Phone src="/landing/wrapped-persona.jpg" alt="Wrapped slide: your sleep persona, The Freestyler" />
              </div>
            </Feature>
            <Feature
              title="Who snored?"
              text="Tap Me or Partner on a few clips and it keeps score. Friendly counts from your own labels; nothing is guessed."
            >
              <div className="flex flex-col items-center gap-4">
                <div className="w-full">
                  <WhoSnored who={who} />
                </div>
                <Phone src="/landing/wrapped-who.jpg" alt="Wrapped slide: who snored, you win 27 to 18" />
              </div>
            </Feature>
            <Feature
              title="Caught you"
              text="Turn one snore into a short video card with its real waveform. Speech is never shareable, and a clip not labelled Me needs an OK first."
            >
              <div className="flex justify-center">
                <Phone src="/landing/caught-you.jpg" alt="Caught you card: Partner, 2:41 am, snore, very loud" />
              </div>
            </Feature>
            <Feature
              title="Trends"
              text="Week by week: how much snoring per hour, and which nights stood out."
              href="/sleep/trends"
              cta="Open trends"
            >
              <TrendsTeaser />
            </Feature>
          </div>
        </Section>

        <Section id="how" label="How it works" title="Sound in, a night out">
          <ol className="grid gap-4 sm:grid-cols-3">
            {STEPS.map(([t, d], i) => (
              <li key={t} className="flex flex-col gap-1.5 border border-[var(--line)] bg-[var(--panel)] p-4">
                <span className="font-mono text-xs text-[var(--accent)]">0{i + 1}</span>
                <h3 className="text-sm font-semibold">{t}</h3>
                <p className="text-sm leading-relaxed text-white/65">{d}</p>
              </li>
            ))}
          </ol>
          <Link
            href="/lab?view=bench"
            className="group flex items-center justify-between gap-3 border border-[var(--line)] p-4 hover:border-white/30"
          >
            <span className="flex flex-col gap-0.5">
              <span className="text-sm font-semibold">See the pipeline as a machine</span>
              <span className="text-sm text-white/60">
                The sound lab&apos;s Spectrograph: mic → mel bands → spectrogram → model, live.
              </span>
            </span>
            <span aria-hidden="true" className="text-[var(--accent)] group-hover:translate-x-0.5">→</span>
          </Link>
        </Section>

        <Section id="privacy" label="Privacy" title="Your nights stay yours">
          <ul className="grid gap-4 sm:grid-cols-3">
            {PRIVACY.map(([t, d]) => (
              <li key={t} className="flex flex-col gap-1.5 border-l-2 border-[var(--accent)] pl-3">
                <h3 className="text-sm font-semibold">{t}</h3>
                <p className="text-sm leading-relaxed text-white/65">{d}</p>
              </li>
            ))}
          </ul>
        </Section>

        <Section id="install" label="Install" title="Put it on your home screen">
          <p className="text-sm text-white/65">
            Open <Link href="/sleep" className="text-white underline underline-offset-2">audiochi sleep</Link>{" "}
            on your phone, then:
          </p>
          <div className="grid gap-4 sm:grid-cols-2">
            <InstallSteps title="iPhone · Safari" steps={PLATFORM_HELP.ios.install} />
            <InstallSteps title="Android · Chrome" steps={ANDROID_STEPS} />
          </div>
        </Section>

        <footer className="flex flex-col gap-4 border-t border-[var(--line)] pt-6">
          <p className="max-w-2xl text-xs leading-relaxed text-white/45" data-test="wellness-note">
            audiochi is for personal insight only. It is not a medical device and does not tell
            you anything about your health. Loudness is an estimate. If you snore loudly with
            gasping or choking, or you are very sleepy during the day, talk to a doctor.
          </p>
          <nav aria-label="Footer" className="flex flex-wrap gap-x-4 gap-y-2 text-xs text-white/55">
            <Link href="/sleep" className="hover:text-white">Sleep</Link>
            <Link href="/lab" className="hover:text-white">Sound lab</Link>
            <Link href="/explore" className="hover:text-white">Embedding map</Link>
            <a href="https://github.com/abroroo/audiochi" target="_blank" rel="noopener noreferrer" className="hover:text-white">
              Source ↗
            </a>
          </nav>
        </footer>
      </main>
    </div>
  );
}

function InstallSteps({ title, steps }) {
  return (
    <div className="border border-[var(--line)] bg-[var(--panel)] p-4">
      <h3 className="panel-label mb-2">{title}</h3>
      <ol className="list-decimal space-y-1 pl-5 text-sm text-white/75">
        {steps.map((s) => (
          <li key={s}>{s}</li>
        ))}
      </ol>
    </div>
  );
}

/** Illustrative bars (labelled as such): the trends page draws the real ones from your nights. */
function TrendsTeaser() {
  const bars = [6.1, 4.8, 7.4, 3.2, 2.9, 5.5, 2.4, 3.1, 2.2, 1.9, 2.6, 1.7, 2.0, 1.4];
  const top = Math.max(...bars);
  return (
    <div className="flex flex-col gap-2 border border-[var(--line)] bg-[#07060c] p-3">
      <div className="flex items-baseline justify-between">
        <span className="panel-label">Snoring, min per hour</span>
        <span className="font-mono text-[10px] text-white/40">example</span>
      </div>
      <div className="flex h-28 items-end gap-1" aria-hidden="true">
        {bars.map((v, i) => (
          <span
            key={i}
            className={i < 7 ? "flex-1 bg-white/25" : "flex-1 bg-[var(--accent)]"}
            style={{ height: `${(v / top) * 100}%` }}
          />
        ))}
      </div>
      <div className="flex justify-between font-mono text-[10px] text-white/45">
        <span>last week</span>
        <span>this week</span>
      </div>
    </div>
  );
}

/**
 * The landing page at "/": what audiochi is (a sleep sound logger), a product film and four
 * feature films cut from the real app (rendered with Remotion, see video/README.md), a live
 * demo of the Night landscape, how it works, privacy, install help and the wellness note.
 * Server-rendered; the client islands are the films, the scroll reveals and the 3D demo.
 */
import Link from "next/link";
import SiteNav from "../SiteNav";
import { PLATFORM_HELP } from "../../sleep/view";
import DemoLandscape from "./DemoLandscape";
import LoopVideo from "./LoopVideo";
import Reveal from "./Reveal";
import { Feature, Section } from "./parts";

// .btn is unlayered CSS, so its colours need ! to give way to the accent fill
const CTA =
  "btn !min-h-[48px] !rounded-full !px-6 !text-sm !font-semibold !border-[var(--accent)] !bg-[var(--accent)] " +
  "!text-[#140a02] hover:!bg-[#fdba74]";
const CTA2 = "btn !min-h-[48px] !rounded-full !px-6 !text-sm";

const V = "/landing/video";
/** Portrait cut below Tailwind's sm breakpoint: the same rule picks the source and the box. */
const PORTRAIT = "(max-width: 639px)";

const FEATURES = [
  {
    film: "landscape",
    title: "Your night as a mountain range",
    text:
      "Every minute of the night becomes a ridge, bass on the left and treble on the right. " +
      "Turn it with a finger, slide to any moment and play what it heard.",
    label: "The Night landscape being turned and scrubbed to a very loud snore",
  },
  {
    film: "wrapped",
    title: "Your night, wrapped",
    text:
      "A short story of the night: how long you snored, the loudest moment, who snored and " +
      "a sleep persona. Save it as a video.",
    label: "The night's wrapped story, tapped through slide by slide",
    href: "/sleep/wrapped",
    cta: "See a wrapped",
  },
  {
    film: "caught",
    title: "Who snored? Caught you.",
    text:
      "Partner, roommate or sibling: tap Me or their name on a few clips and it keeps score. " +
      "Turn one snore into a short video card with its real waveform. Speech is never " +
      "shareable, and a clip not labelled Me needs an OK first.",
    label: "A snore clip labelled with a name, then shared as a Caught you card",
  },
  {
    film: "trends",
    title: "Trends that stay honest",
    text:
      "Night by night against your usual, the hour of the night it happens, and which tags " +
      "go with more snoring, with ranges, not hype.",
    label: "Trends: 30 and 90 days, the hour heatmap and tag effects",
    href: "/sleep/trends",
    cta: "Open trends",
  },
];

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
  return (
    <div className="min-h-dvh overflow-x-clip text-[#e9e6f0]">
      <SiteNav current="/" />
      <main className="mx-auto flex w-full max-w-6xl flex-col gap-24 px-4 pb-16 pt-10 sm:gap-36 sm:px-6 sm:pt-20">
        <section aria-labelledby="hero-h" className="relative flex flex-col items-center gap-10 sm:gap-14">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-24 left-1/2 -z-10 h-[520px] w-[900px] max-w-[160vw] -translate-x-1/2 bg-[radial-gradient(ellipse_at_center,rgba(251,146,60,0.16),rgba(251,146,60,0)_65%)]"
          />
          <div className="flex max-w-3xl flex-col items-center gap-5 text-center sm:gap-6">
            <p className="font-mono text-[11px] uppercase tracking-[0.22em] text-[var(--accent)]">
              Sleep sound logger · on-device
            </p>
            <h1
              id="hero-h"
              className="text-[2.75rem] font-bold leading-[1.02] tracking-[-0.035em] sm:text-7xl"
            >
              See and hear your night.
            </h1>
            <p className="max-w-xl text-lg leading-snug text-white/70 sm:text-xl">
              Snoring, coughs and sleep talk, logged on your phone. Nothing leaves it.
            </p>
            <div className="flex flex-wrap justify-center gap-3 pt-1">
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
          <LoopVideo
            eager
            label="audiochi in use: last night's record, the report, who snored, the night landscape, the wrapped story and trends"
            sources={[
              { src: `${V}/hero-vertical.mp4`, type: "video/mp4", media: PORTRAIT },
              { src: `${V}/hero.webm`, type: "video/webm" },
              { src: `${V}/hero.mp4`, type: "video/mp4" },
            ]}
            poster={{
              src: `${V}/hero.jpg`,
              width: 1600,
              height: 900,
              portrait: { src: `${V}/hero-vertical.jpg`, media: PORTRAIT, width: 720, height: 1280 },
            }}
            className="aspect-[9/16] w-full max-w-[460px] rounded-[28px] border border-white/10 shadow-[0_40px_120px_-40px_rgba(251,146,60,0.4)] sm:aspect-video sm:max-w-none sm:rounded-[32px]"
          />
        </section>

        <Section
          id="features"
          label="In the morning"
          title="What a night looks like"
          intro="Every clip below is the real app on a phone, running on a sample month of nights."
        >
          <div className="flex flex-col gap-20 sm:gap-28">
            {FEATURES.map((f, i) => (
              <Feature key={f.film} n={i + 1} flip={i % 2 === 1} {...f} />
            ))}
          </div>
        </Section>

        <Section
          id="try"
          label="Try it"
          title="Turn the demo night"
          intro="The report's own landscape renderer, live in your browser, on a bundled demo night."
        >
          <Reveal className="mx-auto w-full max-w-3xl">
            <DemoLandscape />
          </Reveal>
        </Section>

        <Section id="how" label="How it works" title="Sound in, a night out">
          <ol className="grid gap-4 sm:grid-cols-3">
            {STEPS.map(([t, d], i) => (
              <li key={t}>
                <Reveal
                  delay={i * 90}
                  className="flex h-full flex-col gap-2 rounded-2xl border border-[var(--line)] bg-[var(--panel)] p-5"
                >
                  <span className="font-mono text-xs text-[var(--accent)]">0{i + 1}</span>
                  <h3 className="text-base font-semibold">{t}</h3>
                  <p className="text-sm leading-relaxed text-white/65">{d}</p>
                </Reveal>
              </li>
            ))}
          </ol>
          <Link
            href="/lab?view=bench"
            className="group flex items-center justify-between gap-3 rounded-2xl border border-[var(--line)] p-5 hover:border-white/30"
          >
            <span className="flex flex-col gap-0.5">
              <span className="text-sm font-semibold">See the pipeline as a machine</span>
              <span className="text-sm text-white/60">
                The sound lab&apos;s Spectrograph: mic → mel bands → spectrogram → model, live.
              </span>
            </span>
            <span aria-hidden="true" className="text-[var(--accent)] transition-transform group-hover:translate-x-0.5">
              →
            </span>
          </Link>
        </Section>

        <Section id="privacy" label="Privacy" title="Your nights stay yours">
          <ul className="grid gap-8 sm:grid-cols-3">
            {PRIVACY.map(([t, d]) => (
              <li key={t} className="flex flex-col gap-2 border-l-2 border-[var(--accent)] pl-4">
                <h3 className="text-base font-semibold">{t}</h3>
                <p className="text-sm leading-relaxed text-white/65">{d}</p>
              </li>
            ))}
          </ul>
        </Section>

        <Section id="install" label="Install" title="Put it on your home screen">
          <p className="-mt-4 text-sm text-white/65 sm:-mt-6">
            Open <Link href="/sleep" className="text-white underline underline-offset-2">audiochi sleep</Link>{" "}
            on your phone, then:
          </p>
          <div className="grid gap-4 sm:grid-cols-2">
            <InstallSteps title="iPhone · Safari" steps={PLATFORM_HELP.ios.install} />
            <InstallSteps title="Android · Chrome" steps={ANDROID_STEPS} />
          </div>
          <div className="flex flex-wrap gap-3">
            <Link href="/sleep" className={CTA}>
              Start tonight
            </Link>
          </div>
        </Section>

        <footer className="flex flex-col gap-5 border-t border-[var(--line)] pt-8">
          <p className="text-sm font-semibold tracking-tight">
            audiochi<span className="text-[var(--accent)]">.</span>{" "}
            <span className="font-normal text-white/50">See and hear your night.</span>
          </p>
          <p className="max-w-2xl text-xs leading-relaxed text-white/45" data-test="wellness-note">
            audiochi is for personal insight only. It is not a medical device and does not tell
            you anything about your health. Loudness is an estimate. If you snore loudly with
            gasping or choking, or you are very sleepy during the day, talk to a doctor.
          </p>
          <p className="text-xs text-white/45">
            Private by design: sound is analysed on your phone and never uploaded. Sound model
            trained on ESC-50 (Piczak, CC BY-NC).
          </p>
          <nav aria-label="Footer" className="flex flex-wrap gap-x-5 gap-y-1 text-xs text-white/55">
            <Link href="/sleep" className="inline-flex min-h-[44px] items-center hover:text-white">Sleep</Link>
            <Link href="/sleep/trends" className="inline-flex min-h-[44px] items-center hover:text-white">Trends</Link>
            <Link href="/lab" className="inline-flex min-h-[44px] items-center hover:text-white">Sound lab</Link>
            <Link href="/explore" className="inline-flex min-h-[44px] items-center hover:text-white">Embedding map</Link>
            <a
              href="https://github.com/abroroo/audiochi"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[44px] items-center hover:text-white"
            >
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
    <div className="rounded-2xl border border-[var(--line)] bg-[var(--panel)] p-5">
      <h3 className="panel-label mb-3">{title}</h3>
      <ol className="list-decimal space-y-1.5 pl-5 text-sm text-white/75">
        {steps.map((s) => (
          <li key={s}>{s}</li>
        ))}
      </ol>
    </div>
  );
}

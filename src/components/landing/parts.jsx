/** Building blocks of the landing page: a titled section and a feature row with its film. */
import Link from "next/link";
import LoopVideo from "./LoopVideo";
import Reveal from "./Reveal";

/**
 * @param {{ id: string, label: string, title: string, intro?: string, children: any }} props
 */
export function Section({ id, label, title, intro, children }) {
  return (
    <section id={id} aria-labelledby={`${id}-h`} className="flex scroll-mt-20 flex-col gap-8 sm:gap-10">
      <Reveal className="flex max-w-2xl flex-col gap-3">
        <p className="font-mono text-[11px] uppercase tracking-[0.22em] text-[var(--accent)]">{label}</p>
        <h2 id={`${id}-h`} className="text-3xl font-semibold leading-[1.1] tracking-tight sm:text-[2.6rem]">
          {title}
        </h2>
        {intro && <p className="text-base leading-relaxed text-white/60 sm:text-lg">{intro}</p>}
      </Reveal>
      {children}
    </section>
  );
}

/** Feature films are 4:5, rendered at 640×800. */
const LOOP = { width: 640, height: 800 };

/**
 * One feature: its film on one side, the words on the other (alternating on wide screens).
 * @param {{ n: number, title: string, text: string, film: string, label: string,
 *   href?: string, cta?: string, flip?: boolean }} props
 *   film = file stem in /landing/video (loop-<film>.mp4 and .jpg); label = what the film shows
 */
export function Feature({ n, title, text, film, label, href, cta = "Open", flip = false }) {
  return (
    <article className="grid items-center gap-6 md:grid-cols-2 md:gap-14 lg:gap-20">
      <Reveal className={flip ? "md:order-last" : ""}>
        <LoopVideo
          label={label}
          sources={[{ src: `/landing/video/loop-${film}.mp4`, type: "video/mp4" }]}
          poster={{ src: `/landing/video/loop-${film}.jpg`, ...LOOP }}
          className="mx-auto aspect-[4/5] w-full max-w-[460px] rounded-[28px] border border-white/10 shadow-[0_30px_80px_-40px_rgba(251,146,60,0.35)]"
        />
      </Reveal>
      <Reveal delay={120} className="flex flex-col gap-3 md:max-w-md">
        <span className="font-mono text-xs text-[var(--accent)]">0{n}</span>
        <h3 className="text-2xl font-semibold tracking-tight sm:text-3xl">{title}</h3>
        <p className="text-base leading-relaxed text-white/65">{text}</p>
        {href && (
          <Link
            href={href}
            className="mt-1 inline-flex min-h-[44px] items-center self-start text-sm font-medium text-[var(--accent)] hover:underline"
          >
            {cta} →
          </Link>
        )}
      </Reveal>
    </article>
  );
}

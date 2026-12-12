/**
 * The one site header: the name (home) on the left, Sleep · Lab · Source on the right. Used by
 * the landing page and the sound lab so both read as one product; fits a 360 px screen.
 */
import Link from "next/link";

const LINKS = [
  { href: "/sleep", label: "Sleep" },
  { href: "/lab", label: "Lab" },
];
const LINK = "inline-flex min-h-[44px] items-center px-1.5 hover:text-white sm:min-h-0";

/**
 * @param {{ current?: string, tagline?: string, heading?: boolean, extra?: { href: string,
 *   label: string, short?: string }[] }} props current = href of this page; heading = the name
 *   is the page's h1 (the lab); extra = links after Lab
 */
export default function SiteNav({ current, tagline, heading = false, extra = [] }) {
  const Brand = heading ? "h1" : "p";
  return (
    <header className="flex items-center justify-between gap-3 border-b border-[var(--line)] px-4 py-1 sm:py-2.5">
      <div className="flex min-w-0 items-baseline gap-2">
        <Brand className="text-sm font-semibold tracking-tight" data-test="spectrogram-title">
          <Link href="/" className="hover:text-white">
            audiochi
          </Link>
        </Brand>
        {tagline && (
          <span className="hidden truncate font-mono text-[11px] text-white/40 md:inline">{tagline}</span>
        )}
      </div>
      <nav aria-label="Site" className="flex shrink-0 items-center gap-1 text-xs text-white/60 sm:gap-3">
        {LINKS.map((l) => (
          <Link
            key={l.href}
            href={l.href}
            aria-current={current === l.href ? "page" : undefined}
            className={`${LINK} ${current === l.href ? "text-white" : ""}`}
          >
            {l.label}
          </Link>
        ))}
        {extra.map((l) => (
          <Link key={l.href} href={l.href} aria-label={l.label} className={LINK}>
            <span className="sm:hidden">{l.short ?? l.label}</span>
            <span className="hidden sm:inline">{l.label}</span>
          </Link>
        ))}
        <a
          href="https://github.com/abroroo/audiochi"
          target="_blank"
          rel="noopener noreferrer"
          className={LINK}
          data-test="author-tag"
        >
          Source ↗
        </a>
      </nav>
    </header>
  );
}

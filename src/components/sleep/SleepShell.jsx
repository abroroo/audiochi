"use client";
/** Frame of every sleep screen: title bar with navigation, global banners, one column. */
import Link from "next/link";
import BannerList from "./BannerList";

const NAV = [
  { href: "/sleep", label: "Tonight" },
  { href: "/sleep/trends", label: "Trends" },
  { href: "/sleep/settings", label: "Settings" },
];
/** The small "sleep" mark: hidden under 400 px so three nav links fit next to the title. */
const BRAND =
  "hidden font-mono text-[11px] uppercase tracking-[0.12em] text-white/45 min-[400px]:inline";

/**
 * @param {{ title: string, current?: string, banners?: any[], onBanner?: Function,
 *   children: any }} props
 */
export default function SleepShell({ title, current, banners = [], onBanner, children }) {
  return (
    <div className="sleep text-[#e9e6f0]">
      <header className="sleep-header flex items-center justify-between gap-3 border-b px-4">
        <div className="flex min-w-0 items-baseline gap-2 py-2">
          <span className={BRAND}>sleep</span>
          <h1 className="truncate text-sm font-semibold tracking-tight">{title}</h1>
        </div>
        <nav aria-label="Sleep" className="flex shrink-0 text-xs">
          {NAV.map((n) => (
            <Link
              key={n.href}
              href={n.href}
              aria-current={current === n.href ? "page" : undefined}
              className={`inline-flex min-h-[44px] items-center px-2 ${
                current === n.href ? "text-white" : "text-white/55 hover:text-white"
              }`}
            >
              {n.label}
            </Link>
          ))}
        </nav>
      </header>
      <BannerList banners={banners} onAction={onBanner} />
      <main className="mx-auto w-full max-w-xl pt-4">{children}</main>
    </div>
  );
}

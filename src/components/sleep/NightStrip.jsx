"use client";
/** Last nights (7 on home) as bars of snoring time (07 "Home", D35, D50); empty nights dashed. */
import Link from "next/link";

const H = 72; // px of the tallest bar

function Bar({ b }) {
  const height = `${(b.pct * H) / 100}px`;
  const fill =
    b.state === "ok" ? (
      <span className="block w-full bg-[var(--accent)]" style={{ height }} />
    ) : (
      <span
        className={`block w-full border border-dashed ${
          b.state === "short" ? "border-white/40" : "border-white/15"
        }`}
        style={{ height: "8px" }}
      />
    );
  const body = (
    <>
      <span className="flex w-full flex-1 items-end">{fill}</span>
      <span className="font-mono text-[10px] text-white/45">{b.day}</span>
    </>
  );
  const cls = "flex h-full min-w-0 flex-1 flex-col items-center gap-1 px-[2px]";
  return b.href ? (
    <Link href={b.href} aria-label={b.label} className={`${cls} hover:bg-white/5`}>
      {body}
    </Link>
  ) : (
    <span role="img" aria-label={b.label} className={cls}>
      {body}
    </span>
  );
}

/** @param {{ strip: any }} props  strip = nightStrip() */
export default function NightStrip({ strip }) {
  return (
    <section aria-labelledby="strip-h" className="flex flex-col gap-2">
      <h2 id="strip-h" className="panel-label flex justify-between gap-2">
        <span>{strip.title}</span>
        <span className="normal-case tracking-normal text-white/55">snoring time</span>
      </h2>
      <div className="flex h-[104px] items-stretch border-b border-[var(--line)] pb-1">
        {strip.bars.map((b) => (
          <Bar key={b.nightOf} b={b} />
        ))}
      </div>
      <p className="text-xs text-white/55">{strip.note}</p>
    </section>
  );
}

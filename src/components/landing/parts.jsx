/** Building blocks of the landing page: a titled section, a feature card and a phone frame. */
import Link from "next/link";

/** @param {{ id: string, label: string, title: string, children: any }} props */
export function Section({ id, label, title, children }) {
  return (
    <section id={id} aria-labelledby={`${id}-h`} className="flex flex-col gap-5">
      <div className="flex flex-col gap-1.5">
        <p className="panel-label">{label}</p>
        <h2 id={`${id}-h`} className="text-2xl font-semibold tracking-tight sm:text-3xl">
          {title}
        </h2>
      </div>
      {children}
    </section>
  );
}

/**
 * @param {{ title: string, text: string, href?: string, cta?: string, children: any }} props
 *   href/cta: an optional link under the text
 */
export function Feature({ title, text, href, cta = "Open", children }) {
  return (
    <article className="flex flex-col gap-4 border border-[var(--line)] bg-[var(--panel)] p-4">
      <div className="flex flex-col gap-1">
        <h3 className="text-base font-semibold">{title}</h3>
        <p className="text-sm leading-relaxed text-white/65">{text}</p>
        {href && (
          <Link href={href} className="mt-1 self-start text-sm text-[var(--accent)] hover:underline">
            {cta} →
          </Link>
        )}
      </div>
      <div className="mt-auto">{children}</div>
    </article>
  );
}

/**
 * A 9:16 frame from the app (432×768 JPEG). Sized up front so nothing shifts while it loads.
 * @param {{ src: string, alt: string }} props
 */
export function Phone({ src, alt }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt={alt}
      width={432}
      height={768}
      loading="lazy"
      decoding="async"
      className="aspect-[9/16] h-auto w-[44%] max-w-[216px] rounded-xl border border-white/10"
    />
  );
}

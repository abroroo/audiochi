"use client";
/**
 * Fades its children up as they scroll into view. Server HTML is visible (no JS, no reveal);
 * only blocks still below the fold after hydration are hidden and then revealed, and never
 * under prefers-reduced-motion.
 */
import { useEffect, useRef, useState } from "react";

/** @param {{ children: any, className?: string, delay?: number }} props delay in ms */
export default function Reveal({ children, className = "", delay = 0 }) {
  const ref = useRef(null);
  const [state, setState] = useState("static"); // static | pending | shown

  useEffect(() => {
    const el = ref.current;
    if (!el || !window.IntersectionObserver) return undefined;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches) return undefined;
    if (el.getBoundingClientRect().top < window.innerHeight) return undefined; // already seen
    setState("pending");
    const io = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) return;
        io.disconnect();
        setState("shown");
      },
      { rootMargin: "0px 0px -10% 0px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <div
      ref={ref}
      style={state === "shown" && delay ? { transitionDelay: `${delay}ms` } : undefined}
      className={`${className} ${
        state === "static" ? "" : "transition-[opacity,transform] duration-700 ease-out"
      } ${state === "pending" ? "translate-y-6 opacity-0" : ""}`}
    >
      {children}
    </div>
  );
}

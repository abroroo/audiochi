"use client";
// Collapsible list of every lifecycle event with its time and details.
import { formatClockSec } from "@/sleep/spike/format";

const SKIP = new Set(["id", "sessionId", "t", "kind", "type"]);

/** @param {{ events: object[] }} props */
export default function EventList({ events }) {
  return (
    <details className="text-xs">
      <summary className="min-h-[44px] cursor-pointer py-3 text-sm text-neutral-400">
        Lifecycle events ({events.length})
      </summary>
      <ol className="space-y-0.5 font-mono" data-testid="events">
        {events.map((e) => (
          <li key={e.id ?? `${e.t}-${e.type}`} className="flex gap-2">
            <span className="shrink-0 text-neutral-500">{formatClockSec(e.t)}</span>
            <span className="shrink-0 text-neutral-200">{e.type}</span>
            <span className="truncate text-neutral-500">{details(e)}</span>
          </li>
        ))}
      </ol>
    </details>
  );
}

/** @param {object} e @returns {string} remaining fields as k=v */
function details(e) {
  return Object.entries(e)
    .filter(([k, v]) => !SKIP.has(k) && v !== undefined)
    .map(([k, v]) => `${k}=${typeof v === "object" ? JSON.stringify(v) : v}`)
    .join(" ");
}

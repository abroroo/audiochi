"use client";
/**
 * "Caught you" share for the clip list (07 "Share a clip", D32, D33): one share at a time,
 * never speech. Clips not labelled Me first ask "They're OK with this?" (`confirm`). The tap
 * that starts making prepares audio inside its gesture; `send` opens the share sheet inside
 * its own gesture. A cancelled share sheet is not an error.
 */
import { useCallback, useRef, useState } from "react";
import { CARD, cardLayout, shareCardModel, shareRule } from "../../sleep/view";

const IDLE = { id: null, state: "idle", progress: 0, card: null, result: null, note: null };

/** @param {{ prepare: Function, make: Function, send: Function }|null} share engine.share */
export default function useShareClip(share) {
  const [s, setS] = useState(IDLE);
  const canvasRef = useRef(null);
  const job = useRef(0);
  const pending = useRef(null); // { row, card } of the clip being shared

  const start = useCallback(
    async (row, { ok = false } = {}) => {
      const rule = shareRule(row);
      if (!share || !rule.allowed) return;
      const same = pending.current?.row.id === row.id;
      const card = same ? pending.current.card : shareCardModel(row);
      pending.current = { row, card };
      if (rule.needsOk && !ok) {
        job.current++;
        return setS({ ...IDLE, id: row.id, state: "confirm", card });
      }
      const prep = share.prepare(); // must run inside the tap (iOS audio)
      const n = ++job.current;
      const mine = () => job.current === n;
      setS({ ...IDLE, id: row.id, state: "making", card });
      let shown = 0;
      const onProgress = (p) => {
        if (!mine() || p - shown < 0.05) return;
        shown = p;
        setS((x) => ({ ...x, progress: p }));
      };
      try {
        const result = await share.make({
          clipId: row.clipId,
          card,
          layout: cardLayout(card),
          size: CARD,
          prep,
          canvas: () => canvasRef.current,
          onProgress,
        });
        if (mine()) setS((x) => ({ ...x, state: "ready", progress: 1, result }));
      } catch (err) {
        if (!mine()) return;
        const note =
          err?.code === "missing" ? "Recording was removed." : "Couldn't make the clip. Try again.";
        setS((x) => ({ ...x, state: "error", note }));
      }
    },
    [share],
  );

  // No await before share.send: the share sheet needs this tap's gesture.
  const send = useCallback(() => {
    if (!share || !s.result) return;
    share.send(s.result).then(
      (how) => {
        if (how === "cancelled") return; // closed the sheet: still ready to send
        const note = how === "shared" ? "Shared." : "Saved to your downloads.";
        setS((x) => ({ ...x, state: "sent", note }));
      },
      () => setS((x) => ({ ...x, state: "error", note: "Couldn't share. Try again." })),
    );
  }, [share, s.result]);

  const close = useCallback(() => {
    job.current++;
    pending.current = null;
    setS(IDLE);
  }, []);

  /** "They're OK with this" (and Try again after an error): make the card, no second ask. */
  const confirm = useCallback(() => {
    if (pending.current) start(pending.current.row, { ok: true });
  }, [start]);

  return { share: s, canvasRef, rule: shareRule, start, confirm, send, close };
}

"use client";
/** /sleep/wrapped?night= or ?week= (07 "Wrapped", D36): load the story, then play it. */
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import useWrapped from "../../hooks/sleep/useWrapped";
import WrappedPlayer from "./WrappedPlayer";

export default function WrappedStory() {
  const q = useSearchParams();
  const w = useWrapped({ night: q.get("night"), week: q.get("week") });
  if (w.status === "ready" && w.story.slides.length) return <WrappedPlayer w={w} />;
  return (
    <div className="sleep flex min-h-[100dvh] flex-col items-center justify-center gap-4">
      {w.status === "loading" ? (
        <div className="skeleton h-64 w-40" aria-label="Loading your story" />
      ) : (
        <>
          <p className="text-sm text-white/70">
            {w.status === "error" ? "Could not read this story." : "Nothing to wrap up here yet."}
          </p>
          <Link href="/sleep" className="btn">
            Back to Tonight
          </Link>
        </>
      )}
    </div>
  );
}

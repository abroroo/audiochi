import { Suspense } from "react";
import WrappedStory from "../../../../components/sleep/WrappedStory";

export const metadata = { title: "Wrapped" };

/** /sleep/wrapped?night=YYYY-MM-DD or ?week=YYYY-MM-DD: the story player (D36). */
export default function WrappedPage() {
  return (
    <Suspense fallback={null}>
      <WrappedStory />
    </Suspense>
  );
}

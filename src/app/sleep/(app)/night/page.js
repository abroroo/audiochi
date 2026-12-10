import { Suspense } from "react";
import NightReport from "../../../../components/sleep/NightReport";
import { ReportLoading } from "../../../../components/sleep/ReportStates";

export const metadata = { title: "Night report" };

/** /sleep/night?id=YYYY-MM-DD: one static page, so it is cached for offline use (D27). */
export default function NightPage() {
  return (
    <Suspense fallback={<ReportLoading />}>
      <NightReport />
    </Suspense>
  );
}

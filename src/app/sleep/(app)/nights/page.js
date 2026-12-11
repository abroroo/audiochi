import AllNights from "../../../../components/sleep/AllNights";

export const metadata = { title: "All nights" };

/** /sleep/nights: every recorded night, a page at a time (D35). */
export default function NightsPage() {
  return <AllNights />;
}

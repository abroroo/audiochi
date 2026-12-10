import DebugPanel from "./DebugPanel";

export const metadata = {
  title: "Sleep engine debug",
  robots: { index: false, follow: false },
};

/** Developer page for M1: drives the sleep engine and shows its in-memory output. */
export default function SleepDebugPage() {
  return <DebugPanel />;
}

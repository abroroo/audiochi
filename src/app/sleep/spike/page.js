// M0 overnight spike route: will a phone survive the night? See docs/sleep/12-roadmap.md.
import SpikeApp from "./SpikeApp";

export const metadata = {
  title: "Sleep spike",
  description: "Overnight survival test for the sleep logger: mic, wake lock and battery log.",
  manifest: "/sleep-spike.webmanifest",
  robots: { index: false },
  appleWebApp: { capable: true, title: "Sleep spike", statusBarStyle: "black" },
  icons: { icon: "/sleep-spike-icon-192.png", apple: "/sleep-spike-icon-180.png" },
};

export const viewport = {
  themeColor: "#000000",
  colorScheme: "dark",
};

export default function SleepSpikePage() {
  return <SpikeApp />;
}

import "./sleep.css";

export const metadata = {
  title: { default: "Sleep", template: "%s · Sleep" },
  description: "Logs snoring, coughs and sleep talk on your phone. Everything stays on the device.",
  manifest: "/sleep.webmanifest",
  robots: { index: false },
  appleWebApp: { capable: true, title: "Sleep", statusBarStyle: "black" },
  icons: { icon: "/sleep-icon-192.png", apple: "/sleep-icon-180.png" },
};

export const viewport = {
  themeColor: "#000000",
  colorScheme: "dark",
  viewportFit: "cover",
};

/** The sleep logger's pages (route group): own manifest, black theme, safe areas. */
export default function SleepAppLayout({ children }) {
  return children;
}

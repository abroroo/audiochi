import { Inter, JetBrains_Mono } from "next/font/google";
import "./globals.css";

const inter = Inter({ subsets: ["latin"], variable: "--font-sans" });
const mono = JetBrains_Mono({ subsets: ["latin"], variable: "--font-mono" });

const SITE_URL = "https://audiochi.vercel.app";
const TITLE = "audiochi: see and hear your night";
const DESCRIPTION =
  "Snoring, coughs and sleep talk, logged on your phone by an on-device sound model. " +
  "See the whole night as a 3D landscape and play back short clips. Nothing leaves it.";
const OG_IMAGE = {
  url: "/images/og-audiochi.png",
  width: 1200,
  height: 630,
  alt: "audiochi: a whole night of sound drawn as a 3D landscape",
};

export const metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: TITLE, template: "%s · audiochi" },
  description: DESCRIPTION,
  openGraph: {
    type: "website",
    url: SITE_URL,
    siteName: "audiochi",
    title: TITLE,
    description: DESCRIPTION,
    images: [OG_IMAGE],
  },
  twitter: {
    card: "summary_large_image",
    title: TITLE,
    description: DESCRIPTION,
    images: [OG_IMAGE.url],
  },
};

export const viewport = {
  themeColor: "#07060c",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" className={`${inter.variable} ${mono.variable}`}>
      <body className="font-sans antialiased">{children}</body>
    </html>
  );
}

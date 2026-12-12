import Instrument from "../../components/Instrument";

const DESCRIPTION =
  "Live spectrogram, pitch tracking, 3D views and a sound classifier I trained myself, all " +
  "running on-device in the browser. The same engine listens to your night in audiochi sleep.";

export const metadata = {
  title: "Sound lab",
  description: DESCRIPTION,
  openGraph: {
    type: "website",
    siteName: "audiochi",
    url: "/lab",
    title: "Sound lab · audiochi",
    description: DESCRIPTION,
    images: [{ url: "/images/og_image.jpg", width: 1200, height: 630, alt: "audiochi live spectrogram" }],
  },
  twitter: { card: "summary_large_image", images: ["/images/og_image.jpg"] },
};

export default function LabPage() {
  return <Instrument />;
}

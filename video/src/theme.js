/** The app's dark palette (src/app/globals.css) and fonts, shared by every composition. */
import { loadFont as loadInter } from "@remotion/google-fonts/Inter";
import { loadFont as loadMono } from "@remotion/google-fonts/JetBrainsMono";

const inter = loadInter("normal", { weights: ["400", "500", "600", "700"], subsets: ["latin"] });
const mono = loadMono("normal", { weights: ["400", "500"], subsets: ["latin"] });

export const C = {
  bg: "#07060c",
  panel: "#0d0c14",
  line: "rgba(255,255,255,0.09)",
  text: "#e9e6f0",
  dim: "rgba(233,230,240,0.62)",
  accent: "#fb923c",
};
export const SANS = inter.fontFamily;
export const MONO = mono.fontFamily;
export const FPS = 30;

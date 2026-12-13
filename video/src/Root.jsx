import { Composition } from "remotion";
import { HERO_FRAMES, Hero } from "./Hero";
import { Loop } from "./Loop";
import { FPS } from "./theme";

/** Feature loops: [id, footage, first source frame, rate, frames, camera keyframes]. */
export const LOOPS = [
  ["LoopLandscape", "landscape", 20, 1.3, 195, [[0, 1.25, 0.3], [195, 1.25, 0.3]]],
  ["LoopWrapped", "wrapped", 100, 1.9, 225, [[0, 1, 0.42], [225, 1, 0.42]]],
  ["LoopCaught", "clips", 40, 1.25, 216, [[0, 1.2, 0.45], [70, 1.2, 0.48], [110, 1.2, 0.53], [196, 1.2, 0.53], [216, 1.2, 0.45]]],
  ["LoopTrends", "trends", 0, 1.35, 222, [[0, 1.2, 0.3], [70, 1.2, 0.3], [120, 1.2, 0.55], [222, 1.2, 0.6]]],
];

export function Root() {
  return (
    <>
      <Composition id="Hero" component={Hero} durationInFrames={HERO_FRAMES} fps={FPS} width={1920} height={1080} />
      <Composition id="HeroVertical" component={Hero} durationInFrames={HERO_FRAMES} fps={FPS} width={1080} height={1920}
        defaultProps={{ vertical: true }} />
      {LOOPS.map(([id, name, from, rate, frames, cam]) => (
        <Composition key={id} id={id} component={Loop} durationInFrames={frames} fps={FPS} width={800} height={1000}
          defaultProps={{ name, from, rate, cam }} />
      ))}
    </>
  );
}

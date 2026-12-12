/**
 * Night landscape frames for the wrapped story and its video (D38): a slow camera sweep
 * rendered offscreen. Null without WebGL (the slide then shows the 2D heatmap).
 */
import { makeRenderer, makeScene } from "./landscapeParts.web";

/**
 * Frames for the wrapped slide and video: render at `t` seconds of a slow sweep, return the
 * canvas to draw from (preserveDrawingBuffer keeps the pixels for drawImage).
 * @param {any} grid
 * @param {{ width: number, height: number, reduced?: boolean }} o
 */
export function createLandscapeStill(grid, { width, height, reduced = false }) {
  const renderer = makeRenderer({ preserveDrawingBuffer: true, alpha: true });
  if (!renderer) return null;
  renderer.setPixelRatio(1);
  renderer.setSize(width, height, false);
  renderer.setClearColor(0x000000, 0); // the slide's own background shows through
  const { scene, terrain, camera } = makeScene(grid, { clear: true });
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
  const radius = 46;
  return {
    canvas: renderer.domElement,
    renderAt(t) {
      const a = -0.55 + (reduced ? 0 : Math.min(t, 12) * 0.09);
      camera.position.set(Math.sin(a) * radius, 21, Math.cos(a) * radius);
      camera.lookAt(0, 1, 0);
      renderer.render(scene, camera);
      return renderer.domElement;
    },
    dispose() {
      terrain.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
}

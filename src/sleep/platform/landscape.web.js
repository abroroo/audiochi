/**
 * Night landscape renderer (D38, three r161; loaded with a dynamic import on the report and
 * wrapped pages only). `createLandscapeView` is the interactive terrain: one-finger orbit,
 * pinch zoom, double-tap reset, tap a ridge to pick its row, a glowing cursor ridge, gentle
 * idle rotation (none with reduced motion), paused when offscreen or hidden. Returns null
 * without WebGL; the caller then draws the 2D heatmap (heatmap.web.js).
 */
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { rowOfFace } from "./landscapeScene.web";
import { makeCursor, makeRenderer, makeScene } from "./landscapeParts.web";

/**
 * @param {HTMLElement} container
 * @param {any} grid landscapeGrid()
 * @param {{ reduced?: boolean, onPick?: (row: number) => void, g?: any }} [o]
 */
export function createLandscapeView(container, grid, { reduced = false, onPick, g = window } = {}) {
  const renderer = makeRenderer();
  if (!renderer) return null;
  renderer.setPixelRatio(Math.min(g.devicePixelRatio || 1, 2));
  renderer.domElement.style.cssText = "display:block;width:100%;height:100%;touch-action:none";
  container.appendChild(renderer.domElement);
  const { scene, terrain, camera } = makeScene(grid);
  const cursor = makeCursor(grid, scene);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.target.set(0, 1, 0);
  Object.assign(controls, { enableDamping: true, enablePan: false, rotateSpeed: 0.6 });
  Object.assign(controls, { minDistance: 14, maxDistance: 70, autoRotateSpeed: 0.35 });
  controls.minPolarAngle = 0.08 * Math.PI;
  controls.maxPolarAngle = 0.48 * Math.PI;
  controls.autoRotate = !reduced;
  controls.update();
  controls.saveState();

  const ray = new THREE.Raycaster();
  let down = null;
  let lastTap = 0;
  const el = renderer.domElement;
  const onDown = (e) => {
    down = { x: e.clientX, y: e.clientY };
    controls.autoRotate = false; // the person took over; no more idle spin
  };
  const onUp = (e) => {
    if (!down || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 6) return (down = null);
    down = null;
    const now = g.performance.now();
    if (now - lastTap < 320) {
      controls.reset();
      lastTap = 0;
      return;
    }
    lastTap = now;
    const box = el.getBoundingClientRect();
    const p = new THREE.Vector2(
      ((e.clientX - box.left) / box.width) * 2 - 1,
      -((e.clientY - box.top) / box.height) * 2 + 1,
    );
    ray.setFromCamera(p, camera);
    const hit = ray.intersectObject(terrain.fill)[0];
    if (hit && onPick) onPick(rowOfFace(grid, hit.faceIndex));
  };
  el.addEventListener("pointerdown", onDown);
  el.addEventListener("pointerup", onUp);

  let raf = 0;
  let visible = true;
  const frame = () => {
    raf = visible && !g.document.hidden ? g.requestAnimationFrame(frame) : 0;
    controls.update();
    renderer.render(scene, camera);
  };
  const run = () => {
    if (!raf && visible && !g.document.hidden) raf = g.requestAnimationFrame(frame);
  };
  const resize = () => {
    const w = container.clientWidth || 1;
    const h = container.clientHeight || 1;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  };
  const ro = g.ResizeObserver ? new g.ResizeObserver(resize) : null;
  ro?.observe(container);
  const io = g.IntersectionObserver
    ? new g.IntersectionObserver(([e]) => ((visible = e.isIntersecting), run()))
    : null;
  io?.observe(container);
  const onVis = () => run();
  g.document.addEventListener("visibilitychange", onVis);
  resize();
  run();

  return {
    canvas: el,
    setCursor: (r) => cursor.set(r),
    resetView: () => controls.reset(),
    dispose() {
      g.cancelAnimationFrame(raf);
      raf = -1;
      ro?.disconnect();
      io?.disconnect();
      g.document.removeEventListener("visibilitychange", onVis);
      el.removeEventListener("pointerdown", onDown);
      el.removeEventListener("pointerup", onUp);
      controls.dispose();
      terrain.dispose();
      cursor.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      el.remove();
    },
  };
}
export { createLandscapeStill } from "./landscapeStill.web";

/**
 * Shared three.js pieces of the night landscape (D38): renderer (null without WebGL), the
 * scene with its terrain and camera, and the cursor ridge.
 */
import * as THREE from "three";
import { BACKGROUND, buildTerrain, place, SIZE } from "./landscapeScene.web";

export function makeRenderer(opts) {
  try {
    const renderer = new THREE.WebGLRenderer({ antialias: true, ...opts });
    // our colours are already display colours: no linear → sRGB lift (it washes them out)
    renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
    return renderer;
  } catch {
    return null;
  }
}

/** @param {any} grid @param {{ clear?: boolean }} [o] clear: transparent, no fog (slides) */
export function makeScene(grid, { clear = false } = {}) {
  const scene = new THREE.Scene();
  if (!clear) {
    scene.background = new THREE.Color(BACKGROUND);
    scene.fog = new THREE.Fog(BACKGROUND, 40, 90);
  }
  const terrain = buildTerrain(THREE, grid);
  scene.add(terrain.group);
  const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 200);
  camera.position.set(0, 17, 38);
  return { scene, terrain, camera };
}

/**
 * The cursor: a bright ridge line plus a thin glowing ribbon riding on that ridge. Both follow
 * the terrain's own points, so they never reach past its edges at any orbit angle.
 */
export function makeCursor(grid, scene) {
  const n = grid.cols;
  const pos = new Float32Array(n * 3);
  const geom = new THREE.BufferGeometry();
  geom.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  const mat = new THREE.LineBasicMaterial({ color: 0xffffff });
  const line = new THREE.Line(geom, mat);
  const band = new Float32Array(n * 2 * 3);
  const glowGeom = new THREE.BufferGeometry();
  glowGeom.setAttribute("position", new THREE.BufferAttribute(band, 3));
  const idx = [];
  for (let c = 0; c < n - 1; c++) {
    const v = c * 2;
    idx.push(v, v + 1, v + 2, v + 1, v + 3, v + 2);
  }
  glowGeom.setIndex(idx);
  const glowMat = new THREE.MeshBasicMaterial({
    color: 0xffd8b5,
    transparent: true,
    opacity: 0.45,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const glow = new THREE.Mesh(glowGeom, glowMat);
  line.frustumCulled = false; // its points move with the cursor
  glow.frustumCulled = false;
  const group = new THREE.Group();
  group.add(line, glow);
  group.visible = false;
  scene.add(group);
  return {
    set(r) {
      group.visible = r !== null && r !== undefined;
      if (!group.visible) return;
      for (let c = 0; c < n; c++) {
        const { x, z } = place(grid, r, c);
        const h = grid.rows[r].gap ? 0 : grid.heights[r * n + c];
        const y = 0.08 + h * SIZE.height;
        pos.set([x, y, z], c * 3);
        band.set([x, y - 0.05, z, x, y + 0.45, z], c * 6);
      }
      geom.attributes.position.needsUpdate = true;
      glowGeom.attributes.position.needsUpdate = true;
    },
    dispose: () => [geom, mat, glowGeom, glowMat].forEach((x) => x.dispose()),
  };
}

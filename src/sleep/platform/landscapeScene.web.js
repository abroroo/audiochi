/**
 * Night landscape geometry (D38), built once from the pure grid (view/landscape.js): one
 * merged mesh of opaque filled ridges (nearer ridges hide the ones behind, as in audiochi's
 * ridgeline) and one set of line segments for the ridge tops. Event rows take their class
 * colour; gap rows lie flat, dimmed and dashed. Two draw calls, whatever the night's length.
 */

export const SIZE = Object.freeze({ width: 22, depth: 40, height: 4.2 });
export const BACKGROUND = 0x07060c;
const BG = [7 / 255, 6 / 255, 12 / 255];
const GAP = [0.32, 0.3, 0.38];

/** Ember ramp for untinted ridges: deep violet → orange → pale gold, by height 0..1. */
export function ember(h) {
  const stops = [
    [0.0, [0.22, 0.12, 0.42]],
    [0.45, [0.84, 0.3, 0.32]],
    [0.75, [0.98, 0.57, 0.24]],
    [1.0, [1.0, 0.86, 0.55]],
  ];
  let i = 0;
  while (i < stops.length - 2 && h > stops[i + 1][0]) i++;
  const [a, ca] = stops[i];
  const [b, cb] = stops[i + 1];
  const k = Math.min(1, Math.max(0, (h - a) / (b - a)));
  return ca.map((v, j) => v + (cb[j] - v) * k);
}

const hex = (s) => [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16) / 255);

/** x, z of grid point (row r, column c); time runs away from the camera. */
export function place(grid, r, c) {
  const rows = Math.max(2, grid.rows.length);
  return {
    x: -SIZE.width / 2 + (SIZE.width * c) / (grid.cols - 1),
    z: SIZE.depth / 2 - (SIZE.depth * r) / (rows - 1),
  };
}

/**
 * @param {any} THREE the three.js module
 * @param {any} grid landscapeGrid()
 * @returns {{ group: any, fill: any, dispose(): void }}
 */
export function buildTerrain(THREE, grid) {
  const { rows, cols, heights } = grid;
  const n = rows.length;
  const fillPos = new Float32Array(n * cols * 2 * 3);
  const fillCol = new Float32Array(n * cols * 2 * 3);
  const index = [];
  const linePos = [];
  const lineCol = [];
  for (let r = 0; r < n; r++) {
    const row = rows[r];
    const tint = row.color ? hex(row.color) : null;
    for (let c = 0; c < cols; c++) {
      const h = row.gap ? 0 : heights[r * cols + c];
      const { x, z } = place(grid, r, c);
      const y = 0.02 + h * SIZE.height;
      const top = row.gap ? GAP : tint || ember(h);
      const mix = row.gap ? 0.15 : 0.14 + 0.4 * h;
      const v = (r * cols + c) * 2;
      fillPos.set([x, y, z, x, -0.02, z], v * 3);
      fillCol.set([...BG.map((b, j) => b + (top[j] - b) * mix), ...BG], v * 3);
      if (c < cols - 1) {
        index.push(v, v + 1, v + 2, v + 1, v + 3, v + 2);
        if (!row.gap || c % 2 === 0) {
          const h2 = row.gap ? 0 : heights[r * cols + c + 1];
          const p2 = place(grid, r, c + 1);
          linePos.push(x, y + 0.01, z, p2.x, 0.03 + h2 * SIZE.height, p2.z);
          const lc = row.gap ? GAP : tint || ember(Math.max(h, h2));
          lineCol.push(...lc, ...lc);
        }
      }
    }
  }
  const fillGeom = new THREE.BufferGeometry();
  fillGeom.setAttribute("position", new THREE.BufferAttribute(fillPos, 3));
  fillGeom.setAttribute("color", new THREE.BufferAttribute(fillCol, 3));
  fillGeom.setIndex(index);
  const fillMat = new THREE.MeshBasicMaterial({
    vertexColors: true,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: 1,
    polygonOffsetUnits: 1,
  });
  const lineGeom = new THREE.BufferGeometry();
  lineGeom.setAttribute("position", new THREE.Float32BufferAttribute(linePos, 3));
  lineGeom.setAttribute("color", new THREE.Float32BufferAttribute(lineCol, 3));
  const lineMat = new THREE.LineBasicMaterial({ vertexColors: true });
  const fill = new THREE.Mesh(fillGeom, fillMat);
  const lines = new THREE.LineSegments(lineGeom, lineMat);
  const group = new THREE.Group();
  group.add(fill, lines);
  return {
    group,
    fill,
    dispose() {
      [fillGeom, lineGeom, fillMat, lineMat].forEach((x) => x.dispose());
    },
  };
}

/** Row of a picked fill triangle. */
export const rowOfFace = (grid, faceIndex) => Math.floor(faceIndex / ((grid.cols - 1) * 2));

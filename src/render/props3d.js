// Props: pick-up items (with a bobbing marker so a thumb can find them), body stashes in the open town, and the small
// furniture the interiors are made of. Vertex-coloured, merged where static.
import * as THREE from 'three';
import { createBuilder } from './geo.js';

export const PROPS = {
  marker: { color: '#f2d04a', height: 1.3, spin: 2.2, bob: 0.08 },
  stash: { crate: '#a8814f', crateBand: '#6b4a2e', bushes: '#4f7a36', closet: '#7a5434' },
};

/** A small pick-up item model by kind (poison, melee, distraction, key, gun, pistol). */
export function itemModel(kind) {
  const B = createBuilder();
  if (kind === 'poison') { B.cyl(0, 0, 0, 0.06, 0.06, 0.16, '#3f8f4a', 8); B.cyl(0, 0.16, 0, 0.025, 0.025, 0.06, '#3f8f4a', 6); B.cyl(0, 0.22, 0, 0.03, 0.03, 0.03, '#6b4a2e', 6); B.box(0, 0.08, 0.061, 0.07, 0.07, 0.005, '#f4efe2'); }
  else if (kind === 'melee') { B.cyl(0, 0, 0, 0.16, 0.14, 0.05, '#2b2b2b', 14); B.box(0.32, 0.03, 0, 0.32, 0.03, 0.04, '#5a3d24'); }
  else if (kind === 'distraction') { B.cyl(0, 0, 0, 0.03, 0.03, 0.22, '#c9302c', 8); B.box(0, 0.24, 0, 0.01, 0.06, 0.01, '#d9c38a'); }
  else if (kind === 'key') { B.box(0, 0.02, 0, 0.18, 0.02, 0.03, '#c9a74a'); B.cyl(-0.1, 0, 0, 0.05, 0.05, 0.03, '#c9a74a', 10); }
  else if (kind === 'pistol') { B.box(0, 0.04, 0, 0.22, 0.05, 0.04, '#2b2b2b'); B.box(-0.07, 0, 0, 0.05, 0.1, 0.04, '#5a3d24'); }
  else { B.box(0, 0.03, 0, 1.0, 0.05, 0.05, '#5a3d24'); B.box(0.35, 0.05, 0, 0.5, 0.025, 0.025, '#333'); }
  const g = new THREE.Group(); g.add(B.mesh(new THREE.MeshLambertMaterial({ vertexColors: true })));
  return g;
}

/** An item lying in the world with its marker. */
export function itemPickup(kind, C = PROPS.marker) {
  const g = new THREE.Group(), it = itemModel(kind); it.position.y = 0.85; g.add(it);
  const mk = new THREE.Mesh(new THREE.OctahedronGeometry(0.14), new THREE.MeshBasicMaterial({ color: C.color }));
  mk.position.y = C.height + 0.4; g.add(mk); g.userData.marker = mk; g.userData.item = it;
  return g;
}
export function animatePickup(g, t, C = PROPS.marker) {
  const mk = g.userData.marker; if (!mk) return;
  mk.rotation.y = t * C.spin; mk.position.y = C.height + 0.4 + Math.sin(t * 3) * C.bob;
}

/** A body stash in the town: a crate (on a crate stack), a clump of bushes or a closet against a wall. */
export function stashModel(B, kind, x, z, C = PROPS.stash) {
  if (kind === 'crate') {
    B.block(x, 0, z, 1.3, 1.0, 1.3, C.crate); for (const y of [0.15, 0.85]) B.block(x, y - 0.04, z, 1.34, 0.08, 1.34, C.crateBand);
    B.block(x + 1.0, 0, z + 0.3, 0.7, 0.7, 0.7, C.crate);
  } else if (kind === 'bushes') {
    for (const [dx, dz, r] of [[0, 0, 0.9], [0.8, 0.3, 0.7], [-0.7, 0.4, 0.75], [0.2, -0.6, 0.7]]) B.sphere(x + dx, r * 0.75, z + dz, r, C.bushes, 7);
  } else { // closet
    B.block(x, 0, z, 1.1, 2.1, 0.6, C.closet); B.block(x - 0.27, 0.2, z + 0.31, 0.5, 1.7, 0.02, '#8a6240'); B.block(x + 0.27, 0.2, z + 0.31, 0.5, 1.7, 0.02, '#8a6240');
  }
}

// ---------------------------------------------------------------- furniture for interiors (into a builder)
export const furniture = {
  table(B, x, z, w, d, color = '#7a5434') { B.block(x, 0.72, z, w, 0.06, d, color); for (const sx of [-1, 1]) for (const sz of [-1, 1]) B.block(x + sx * (w / 2 - 0.08), 0, z + sz * (d / 2 - 0.08), 0.08, 0.72, 0.08, '#5a3d24'); },
  cloth(B, x, z, w, d, color = '#f4efe2') { B.block(x, 0.78, z, w + 0.1, 0.01, d + 0.1, color); },
  chair(B, x, z, ry, color = '#6b4a2e') { const c = Math.cos(ry), s = Math.sin(ry); B.block(x, 0.42, z, 0.45, 0.05, 0.45, color, ry); B.block(x - s * 0.21, 0.47, z - c * 0.21, 0.45, 0.6, 0.05, color, ry); for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) B.block(x + a * 0.19, 0, z + b * 0.19, 0.05, 0.42, 0.05, '#4a3220'); },
  place(B, x, z) { B.cyl(x, 0.79, z, 0.13, 0.13, 0.015, '#f8f6f0', 12); B.cyl(x + 0.18, 0.79, z - 0.1, 0.03, 0.035, 0.14, '#cfe3ea', 8); B.box(x - 0.18, 0.8, z, 0.02, 0.01, 0.18, '#c9c9c9'); },
  counter(B, x, z, w, d) { B.block(x, 0, z, w, 0.9, d, '#e9e1cf'); B.block(x, 0.9, z, w + 0.05, 0.05, d + 0.05, '#8d8d8d'); },
  stove(B, x, z) { B.block(x, 0, z, 1.2, 0.85, 0.7, '#2b2b2b'); for (const dx of [-0.3, 0.3]) B.cyl(x + dx, 0.85, z, 0.15, 0.15, 0.02, '#7a2a1a', 10); B.cyl(x, 2.0, z - 0.2, 0.15, 0.15, 1.3, '#3a3a3a', 8); },
  pot(B, x, z) { B.cyl(x, 0.87, z, 0.22, 0.24, 0.3, '#9a9a9a', 12); B.cyl(x, 1.17, z, 0.23, 0.23, 0.03, '#7a7a7a', 12); },
  crate(B, x, z, s = 0.7) { B.block(x, 0, z, s, s, s, '#a8814f'); B.block(x, s * 0.45, z, s + 0.02, 0.06, s + 0.02, '#6b4a2e'); },
  bars(B, x, z, w, h, ry = 0) { const n = Math.round(w / 0.18), c = Math.cos(ry), s = Math.sin(ry); for (let i = 0; i <= n; i++) { const t = -w / 2 + (i * w) / n; B.block(x + t * c, 0, z - t * s, 0.05, h, 0.05, '#2f2f2f'); } B.block(x, h - 0.1, z, w, 0.1, 0.08, '#2f2f2f', ry); B.block(x, 1.0, z, w, 0.06, 0.06, '#2f2f2f', ry); },
  cot(B, x, z) { B.block(x, 0.3, z, 0.8, 0.15, 1.9, '#8a8a7a'); B.block(x, 0.45, z - 0.75, 0.6, 0.12, 0.35, '#e9e1cf'); for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) B.block(x + a * 0.35, 0, z + b * 0.9, 0.05, 0.3, 0.05, '#4a4a4a'); },
  rifleRack(B, x, z) { B.block(x, 0, z, 1.4, 1.6, 0.25, '#5a3d24'); for (let i = 0; i < 4; i++) { B.block(x - 0.5 + i * 0.33, 0.25, z + 0.15, 0.05, 1.2, 0.05, '#4a3220'); B.block(x - 0.5 + i * 0.33, 0.9, z + 0.17, 0.025, 0.5, 0.025, '#333'); } },
  pistol(B, x, z, y = 0.78) { B.box(x, y + 0.03, z, 0.22, 0.05, 0.04, '#2b2b2b'); B.box(x - 0.07, y + 0.03, z + 0.04, 0.05, 0.04, 0.08, '#5a3d24'); },
  bench(B, x, z, w) { B.block(x, 0, z, w, 0.5, 0.9, '#5a3d24'); B.block(x, 0, z - 0.6, w + 0.2, 1.3, 0.9, '#6b4a2e'); B.block(x, 1.3, z - 0.6, w + 0.3, 0.08, 1.0, '#4a3220'); },
  portrait(B, x, y, z, w = 1.2, h = 1.6) { B.box(x, y, z, w + 0.16, h + 0.16, 0.06, '#c9a74a'); B.box(x, y, z + 0.03, w, h, 0.02, '#3f5f34'); B.sphere(x, y + h * 0.15, z + 0.05, w * 0.22, '#e9b48c', 8); B.box(x, y + h * 0.36, z + 0.06, w * 0.5, 0.12, 0.02, '#3f5f34'); B.box(x, y - h * 0.25, z + 0.05, w * 0.6, h * 0.4, 0.02, '#2f4728'); },
  chandelier(B, x, z, y = 3.2) { B.cyl(x, y - 0.4, z, 0.02, 0.02, 0.6, '#c9a74a', 4); B.cyl(x, y - 0.55, z, 0.45, 0.3, 0.12, '#c9a74a', 10); for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; B.sphere(x + Math.cos(a) * 0.42, y - 0.38, z + Math.sin(a) * 0.42, 0.06, '#fff2c0', 6); } },
};

// A merge-everything geometry builder: static scenery goes in as coloured boxes, cylinders and quads and comes out as
// ONE mesh with vertex colours (one draw call, no textures), which is what a phone can afford for a whole town.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const col = new THREE.Color();
const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), s = new THREE.Vector3();

export function rng(seed) { let x = seed >>> 0; return () => ((x = (x * 1664525 + 1013904223) >>> 0) / 4294967296); }

export function createBuilder() {
  const parts = [];
  function put(g, color, x, y, z, ry = 0, rx = 0, rz = 0) {
    g = g.index ? g.toNonIndexed() : g;
    g.deleteAttribute('uv');
    e.set(rx, ry, rz); q.setFromEuler(e); m4.compose(v.set(x, y, z), q, s.set(1, 1, 1));
    g.applyMatrix4(m4);
    col.set(color);
    const n = g.attributes.position.count, c = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { c[i * 3] = col.r; c[i * 3 + 1] = col.g; c[i * 3 + 2] = col.b; }
    g.setAttribute('color', new THREE.BufferAttribute(c, 3));
    parts.push(g);
    return g;
  }
  return {
    /** box centred at (x, y, z), size (w, h, d), turned ry about y */
    box: (x, y, z, w, h, d, color, ry = 0) => put(new THREE.BoxGeometry(w, h, d), color, x, y, z, ry),
    /** box standing on y0 (bottom face at y0) */
    block: (x, y0, z, w, h, d, color, ry = 0) => put(new THREE.BoxGeometry(w, h, d), color, x, y0 + h / 2, z, ry),
    cyl: (x, y0, z, r0, r1, h, color, seg = 8) => put(new THREE.CylinderGeometry(r1, r0, h, seg), color, x, y0 + h / 2, z),
    cone: (x, y0, z, r, h, color, seg = 8) => put(new THREE.ConeGeometry(r, h, seg), color, x, y0 + h / 2, z),
    sphere: (x, y, z, r, color, seg = 8) => put(new THREE.SphereGeometry(r, seg, Math.max(4, seg >> 1)), color, x, y, z),
    /** flat rect on the ground at height y (x0..x1, z0..z1) */
    flat: (x0, z0, x1, z1, y, color) => put(new THREE.PlaneGeometry(x1 - x0, z1 - z0), color, (x0 + x1) / 2, y, (z0 + z1) / 2, 0, -Math.PI / 2),
    /** an already-placed geometry, coloured */
    addGeo: (g, color) => put(g, color, 0, 0, 0),
    get count() { return parts.length; },
    /** one mesh of everything added so far */
    mesh(material) {
      const g = mergeGeometries(parts, false);
      g.computeBoundingSphere();
      return new THREE.Mesh(g, material);
    },
  };
}

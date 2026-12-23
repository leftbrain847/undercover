// What flies when something goes wrong: soft smoke and dust, sparks, splinters, hats and a boot. Everything is a function of an age in
// seconds (falls.js), from a fixed seed, so it looks the same live, in the payoff shot and after a skip. Drawing only.
import * as THREE from 'three';

/** A soft round puff with a ragged edge, made here: no picture to load. */
function puffTexture(n = 64) {
  const data = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const u = (x + 0.5) / n * 2 - 1, v = (y + 0.5) / n * 2 - 1, a = Math.atan2(v, u), r = Math.hypot(u, v) * (1 + 0.1 * Math.sin(a * 5) + 0.07 * Math.sin(a * 9 + 2));
    const k = Math.max(0, Math.min(1, (1 - r) / 0.45)), shade = 205 + 50 * Math.max(0, -v); data.set([shade, shade, shade, Math.round(255 * k * k * (3 - 2 * k))], (y * n + x) * 4);
  }
  const t = new THREE.DataTexture(data, n, n); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return t;
}
const rnd = (i, k) => { const s = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453; return s - Math.floor(s); };

export function createAccidentFx(scene) {
  let map = null; const pools = new Map(), pieces = new Map();
  const pool = (key, C) => {
    let p = pools.get(key); if (p) return p; map ??= puffTexture();
    p = Array.from({ length: C.count }, (_, i) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map, color: C.colors[i % C.colors.length], transparent: true, depthWrite: false, blending: C.add ? THREE.AdditiveBlending : THREE.NormalBlending, fog: false })); s.name = 'fall_puff'; s.visible = false; scene.add(s); return s; });
    pools.set(key, p); return p;
  };
  /** A burst t seconds old at a spot: C { count, colors, life, spread: [across, up], rise, size: [from, to], alpha, add, gravity, flicker }. t null or < 0: nothing. */
  function puffs(key, C, t, at) {
    if (!at || t == null || !(t >= 0)) { for (const s of pools.get(key) ?? []) s.visible = false; return; }
    pool(key, C).forEach((s, i) => {
      const life = C.life * (0.7 + 0.3 * rnd(i, 1)), age = C.flicker ? (t * C.flicker + rnd(i, 7)) % 1 * life : t - (C.stagger ?? 0) * rnd(i, 6), u = age / life; s.visible = u >= 0 && u < 1; if (!s.visible) return;
      const a = rnd(i, 2) * Math.PI * 2, out = Math.sqrt(rnd(i, 3)), go = 1 - Math.exp(-(C.speed ?? 6) * age);
      s.position.set(at.x + Math.cos(a) * out * C.spread[0] * go, at.y + (rnd(i, 4) - 0.35) * C.spread[1] * go + C.rise * age - (C.gravity ?? 0) * age * age, at.z + Math.sin(a) * out * C.spread[0] * go);
      s.scale.setScalar((C.size[0] + (C.size[1] - C.size[0]) * Math.min(1, go + 0.3 * u)) * (0.75 + 0.5 * rnd(i, 5))); s.material.rotation = rnd(i, 8) * 6 + age * (rnd(i, 9) - 0.5);
      s.material.opacity = C.alpha * Math.min(1, (1 - u) / 0.35) * (C.until ? Math.max(0, Math.min(1, (C.until - t) / 0.25)) : 1);
    });
  }
  const paint = (color) => new THREE.MeshStandardMaterial({ color, roughness: 0.75 });
  const make = {
    cap: ({ crown, band }) => { const g = new THREE.Group(), add = (geo, c, y, z = 0) => { const m = new THREE.Mesh(geo, paint(c)); m.position.set(0, y, z); g.add(m); };
      add(new THREE.CylinderGeometry(0.17, 0.135, 0.085, 18), crown, 0.065); add(new THREE.CylinderGeometry(0.132, 0.132, 0.055, 18), band, 0); add(new THREE.CylinderGeometry(0.11, 0.11, 0.012, 18, 1, false, -Math.PI / 2, Math.PI), '#14110f', -0.025, 0.075); return g; },
    boot: () => { const g = new THREE.Group(), add = (geo, y, z) => { const m = new THREE.Mesh(geo, paint('#17120f')); m.position.set(0, y, z); g.add(m); };
      add(new THREE.CylinderGeometry(0.085, 0.07, 0.34, 12), 0.09, 0); add(new THREE.BoxGeometry(0.13, 0.1, 0.27), -0.1, 0.07); add(new THREE.BoxGeometry(0.14, 0.025, 0.29), -0.16, 0.07); return g; },
    splinter: ({ color }) => new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.22, 0.03), paint(color)),
  };
  /** One thing thrown, t seconds after it left: from, to (world), rise (m above the straight line), over (s), spin (turns). t < 0 or null: hidden; past `over` it lies at `to`. */
  function thrown(key, kind, look, t, q) {
    let o = pieces.get(key); if (!q || t == null || !(t >= 0)) { if (o) o.visible = false; return; }
    if (!o) { o = make[kind](look); o.name = `fall_${kind}`; pieces.set(key, o); scene.add(o); }
    const u = Math.min(1, t / q.over), spin = (1 - u) * q.spin * Math.PI * 2; o.visible = true;
    o.position.set(q.from.x + (q.to.x - q.from.x) * u, q.from.y + (q.to.y - q.from.y) * u + 4 * q.rise * u * (1 - u), q.from.z + (q.to.z - q.from.z) * u);
    o.rotation.set(spin + (kind === 'boot' ? Math.PI / 2 * u : 0), spin * 0.4, spin * 0.7);
  }
  return { puffs, thrown };
}

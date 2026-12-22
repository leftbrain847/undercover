// Fireworks over the residence while the general's dinner goes on: bursts of points that open, fall and fade, high enough to
// see over the roofs. They are the cover for a loud shot (the sim's `loud`). One draw call a burst; no lights of their own
// (a burst brightens the light pool for a moment).
import * as THREE from 'three';

export const FIREWORKS = { bursts: 4, points: 90, every: [0.5, 1.3], height: [32, 52], spread: 60, speed: 13, gravity: 5, life: 1.9, size: 1.1, colors: ['#ff5a4a', '#ffd24a', '#6ae08a', '#7ab8ff', '#ff8ad8', '#fff2c8'], at: { x: 75, z: 100 } };

export function createFireworks(C = FIREWORKS) {
  const group = new THREE.Group(); group.name = 'fireworks'; let next = 0.2, n = 0, seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const pool = Array.from({ length: C.bursts }, () => {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(C.points * 3), 3)); const m = new THREE.Points(g, new THREE.PointsMaterial({ size: C.size, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })); m.visible = false; m.frustumCulled = false; group.add(m);
    const dir = new Float32Array(C.points * 3); for (let i = 0; i < C.points; i++) { const y = 1 - (2 * (i + 0.5)) / C.points, r = Math.sqrt(1 - y * y), a = i * 2.39996; dir.set([Math.cos(a) * r, y, Math.sin(a) * r], i * 3); } return { m, dir, t: Infinity, o: [0, 0, 0] };
  });
  return {
    group,
    update(dt, { on, pool: lights }) {
      if (on && (next -= dt) <= 0) { next = C.every[0] + rnd() * (C.every[1] - C.every[0]); const b = pool[n++ % pool.length]; b.t = 0; b.o = [C.at.x + (rnd() - 0.5) * C.spread, C.height[0] + rnd() * (C.height[1] - C.height[0]), C.at.z + (rnd() - 0.5) * C.spread]; b.m.material.color.set(C.colors[Math.floor(rnd() * C.colors.length)]); b.m.visible = true; lights?.flash({ x: b.o[0], y: 24, z: b.o[2], color: b.m.material.color.getStyle(), intensity: 220, distance: 70, seconds: 0.5 }); }
      for (const b of pool) { if (b.t === Infinity) continue; b.t += dt; const u = b.t / C.life; if (u >= 1) { b.t = Infinity; b.m.visible = false; continue; } const p = b.m.geometry.attributes.position, d = C.speed * (1 - Math.exp(-2.2 * b.t)) / 2.2, g = C.gravity * b.t * b.t * 0.5; for (let i = 0; i < C.points; i++) p.setXYZ(i, b.o[0] + b.dir[i * 3] * d, b.o[1] + b.dir[i * 3 + 1] * d - g, b.o[2] + b.dir[i * 3 + 2] * d); p.needsUpdate = true; b.m.material.opacity = Math.min(1, 1.6 * (1 - u)); }
    },
    get live() { return pool.filter((b) => b.t !== Infinity).length; },
  };
}

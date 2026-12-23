// What streams in while you play, and when (3D_engine stream.js, prime.js): the rooms' shaders, textures and geometry before you
// reach a door, and the townsfolk who come dressed (each has his own mesh and picture). One queue, one slice of each frame.
import { createStreamer } from '../../vendor/3d_engine/stream.js';
import { primeJobs } from '../../vendor/3d_engine/prime.js';

export const STREAMING = {
  device: 'phone',
  room: { near: 34 }, // m from a room's door at which its things go to the GPU
  folk: { near: 90, showFrom: 35 }, // m to a walker at which he is asked for; he first appears at least this far off, or behind you
};

export function createStreaming({ renderer, scene, camera, interiors, doorOf, folk, kit, C = STREAMING }) {
  const S = createStreamer({ device: C.device, onError: (id, k, e) => console.warn(`stream ${id} failed`, e) }), here = new Set(), shown = new Set(); const failed = !kit?.dressed;
  for (const k of interiors.keys) {
    const d = doorOf(k); if (!d) continue; const g = () => interiors.groups[k];
    S.add({ id: `room:${k}`, x: d.x, z: d.z, near: C.room.near, levels: [{ jobs: () => [() => interiors.build(k), () => g().userData.textured, ...primeJobs(renderer, g, scene, camera), () => k] }] });
  }
  let walkers = []; const at = new Map();
  if (kit?.dressed) for (const name of new Set(folk.lanes.map((l) => l.person).filter(Boolean))) {
    at.set(name, { x: 1e6, z: 1e6 });
    S.add({ id: `folk:${name}`, x: 0, z: 0, near: C.folk.near, at: () => at.get(name), levels: [{ load: () => kit.person(name), jobs: () => [...primeJobs(renderer, () => kit.dressed.people.get(name).scene, scene, camera), () => { here.add(name); return name; }] }] });
  }
  const away = (p, v) => { const dx = p.x - v.x, dz = p.z - v.z; return Math.hypot(dx, dz) > C.folk.showFrom || dx * v.dirX + dz * v.dirZ < 0; };
  return {
    S,
    /** Each frame, before the people are drawn. v: { x, z, y, vx, vz, dirX, dirZ, fov }. people: the walkers now. Returns those who may be drawn. */
    walkers(people, v) {
      if (failed) return people; // no period clothes at all: the casual looks, as before
      for (const p of at.values()) p.x = p.z = 1e6;
      for (const p of people) { const a = at.get(p.person); if (a && Math.hypot(p.x - v.x, p.z - v.z) < Math.hypot(a.x - v.x, a.z - v.z)) { a.x = p.x; a.z = p.z; } }
      walkers = people.filter((p) => { if (shown.has(p.id)) return true; if (!here.has(p.person) || !away(p, v)) return false; shown.add(p.id); return true; }); return walkers;
    },
    update(v, dt) { S.update(v, dt); },
  };
}

/** Behind the loading screen: everything the first view needs, on the GPU. show: groups hidden now that play will show at a moment's notice. */
export async function primeFirstView({ renderer, scene, camera, show = [] }) {
  const hid = []; for (const g of show) g.traverse((o) => { if (!o.visible) { hid.push(o); o.visible = true; } });
  let p; try { p = renderer.compileAsync(scene, camera); } finally { for (const o of hid) o.visible = false; }
  await p;
}

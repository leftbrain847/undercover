// What streams in while you play, and when (3D_engine stream.js, prime.js): the rooms' shaders, textures and geometry before you
// reach a door, and the townsfolk who come dressed (each has his own mesh and picture). One queue, one slice of each frame.
import { createStreamer } from '../../vendor/3d_engine/stream.js';
import { primeJobs } from '../../vendor/3d_engine/prime.js';
import { fineArt, fineJobs, furnishAsk, fineSurfaces, hallJobs, surfaceTexture, unwear, wear } from './fine_rooms.js';
import { bytesOf } from './assets.js';
import { scaledPicture } from './pictures.js';
import { SEWN } from './sewn.js';
import { BAKED, splitFurniture, VEHICLES } from './baked.js';
import { TOWN_ROOMS } from '../town/town_rooms.js';
import { roomGeometry } from '../town/room_walk.js';

export const STREAMING = {
  device: 'phone',
  room: { near: 32 }, other: { near: 15 }, // the story's rooms; the town's other buildings
   // m from a room's door at which it is dressed (fine_rooms.js); let go of again a fifth further off, once out of view
  folk: { near: 90, showFrom: 35 }, // m to a walker at which he is asked for; he first appears at least this far off, or behind you
};

/** Pictures shared between rooms: each surface is decoded when the first room wants it and let go when the last one is done with it. */
export function createShelf(THREE, bytes, decode = pictureOf) {
  const held = new Map(); // name -> { count, ready: Promise<{ c, n, r }> }
  return {
    held,
    take(name) { let h = held.get(name); if (!h) { h = { count: 0, maps: null }; h.ready = Promise.all(Object.entries(bytes[name]).map(async ([m, b]) => [m, surfaceTexture(THREE, await decode(b), name, m)])).then((l) => (h.maps = Object.fromEntries(l))); h.ready.catch(() => held.delete(name)); held.set(name, h); } h.count++; return h.ready; },
    give(name) { const h = held.get(name); if (h && --h.count <= 0) { held.delete(name); h.ready.then((m) => { for (const t of Object.values(m)) { t.dispose(); t.image?.close?.(); } }, () => {}); } },
  };
}
/** px: no wider than this. */
export async function pictureOf(asset, px = 0) { return scaledPicture(new Blob([await bytesOf(asset)], { type: 'image/webp' }), px, { colorSpaceConversion: 'none' }); }

/** sewn: { jobs(kit, key, prime), near(kit, key, send) } from figures3d.js (passed in, so tests of this file need no bodies). */
export function createStreaming({ renderer, scene, camera, interiors, doorOf, folk, kit, fine = null, sewn = null, riders = [], C = STREAMING }) {
  const S = createStreamer({ device: C.device, onError: (id, k, e) => console.warn(`stream ${id} failed`, e) }), here = new Set(), shown = new Set(); const failed = !kit?.dressed;
  for (const k of interiors.keys) { const near = TOWN_ROOMS[k] ? C.other.near : C.room.near;
    const d = doorOf(k); if (!d) continue; const g = () => interiors.groups[k];
    const plain = () => [() => interiors.build(k), () => g().userData.textured, ...primeJobs(renderer, g, scene, camera), () => k];
    const parts = k === 'hall' ? ['hall_low', 'hall_up'] : [k]; if (!parts.every((p) => fine?.light[p])) { S.add({ id: `room:${k}`, x: d.x, z: d.z, near, levels: [{ jobs: plain }] }); continue; }
    const names = [...fineSurfaces(k), ...fineArt(k)], text = new TextDecoder();
    S.add({ id: `room:${k}`, x: d.x, z: d.z, near, levels: [{
      load: async () => { if (k !== 'hall') interiors.build(k); const bake = !!fine.baked?.has(k) && !!fine.furnisher?.alive, two = bake ? splitFurniture(k, interiors.rooms[k].furniture) : null, drawing = k === 'hall' || !fine.furnisher ? null : fine.furnisher.ask(furnishAsk(k, interiors.rooms[k], two?.stay)), going = bake ? fine.furnisher.ask(furnishAsk(k, interiors.rooms[k], two.go, false)) : null; const [lights, ...sheets] = await Promise.all([Promise.all(parts.map(async (p) => { const B = fine.light[p], [image, way, json] = await Promise.all([pictureOf(B.image), pictureOf(B.way), bytesOf(B.json)]); return { image, way, json: JSON.parse(text.decode(json)) }; })), ...names.map((n) => fine.shelf.take(n))]); return { drawn: await drawing, go: await going, light: lights[0], lights: Object.fromEntries(parts.map((p, i) => [p, lights[i]])), maps: Object.fromEntries(names.map((n, i) => [n, sheets[i]])) }; },
      jobs: (q) => { let room = null; const steps = (k === 'hall' ? hallJobs : fineJobs)({ key: k, lights: q.lights, g: interiors.build(k), room: interiors.rooms[k], maps: (n) => q.maps[n], light: q.light, drawn: q.drawn, go: q.go, env: fine.env(), cut: interiors.cut }); return [() => TOWN_ROOMS[k] && roomGeometry(TOWN_ROOMS[k].rooms[0]), ...steps.slice(0, -1), () => { room = steps.at(-1)(); }, () => { for (const o of room.swap) { o.was ??= o.mesh.material; wear(o); } }, ...primeJobs(renderer, g, scene, camera), () => { for (const o of room.swap) unwear(o); return room; }]; },
      show: (r) => { r.show(); interiors.fine.set(k, r); }, drop: () => { for (const n of names) fine.shelf.give(n); },
      free: (r) => { interiors.fine.delete(k); r.dispose(); for (const n of names) fine.shelf.give(n); },
    }] });
  }
  if (fine?.baked) for (const k of interiors.keys) if (fine.baked.has(k) && doorOf(k)) { // the baked furniture, as you are about to walk in (baked.js)
    const mid = { ...interiors.middle(k), y: interiors.frame(k).y ?? 0 }; let build = null; // from the room's own middle: the general's rooms share one front door
    S.add({ id: `baked:${k}`, x: mid.x, z: mid.z, at: () => mid, near: BAKED.near, levels: [{
      load: () => { interiors.build(k); /* the town's other rooms are built on the way in: the furniture may be asked for first */ return fine.baked.load(k); }, drop: () => fine.baked.give(k),
      jobs: () => { build = fine.baked.steps(k, interiors.rooms[k], { light: () => interiors.fine.get(k).lights[0], env: fine.env(), cut: interiors.cut }); const b = build; return [async () => { while (!interiors.fine.get(k)) await new Promise((ok) => setTimeout(ok, 120)); } /* the room itself first: they are lit by its light */, ...b.steps, () => { interiors.groups[k].add(b.group); }, ...primeJobs(renderer, () => b.group, scene, camera), () => b]; },
      show: (b) => { b.group.visible = true; interiors.fine.get(k)?.drawnToo?.(false); }, hide: (b) => { b.group.visible = false; interiors.fine.get(k)?.drawnToo?.(true); },
      free: (b) => { b.dispose(); fine.baked.give(k); },
    }] });
  }
  const plain = fine?.baked?.hasVehicles() ? Object.keys(VEHICLES.items).map((n) => scene.getObjectByName(n)).filter(Boolean) : []; if (plain.length) { // the truck and the general's car at the gate
    const props = fine.baked.props, mid = { x: plain.reduce((a, o) => a + o.position.x, 0) / plain.length, z: plain.reduce((a, o) => a + o.position.z, 0) / plain.length }, show = (g, on) => { g.visible = on; for (const o of plain) o.visible = !on; }; let G = null;
    S.add({ id: 'vehicles', ...mid, near: VEHICLES.near, levels: [{ load: () => props.load(VEHICLES.set), jobs: () => [() => { G = fine.baked.vehicles(plain, fine.env()); G.visible = false; plain[0].parent.add(G); }, ...primeJobs(renderer, () => G, scene, camera), () => G], show: (g) => show(g, true), hide: (g) => show(g, false), free: (g) => { g.removeFromParent(); props.unload(VEHICLES.set); } }] });
  }
  const homes = Object.entries(TOWN_ROOMS).flatMap(([k, r]) => { const d = doorOf(k); return d ? [{ x: d.x, z: d.z, people: r.people.map((p) => p.person) }] : []; });
  let walkers = []; const at = new Map();
  if (kit?.dressed) for (const name of new Set([...folk.lanes.map((l) => l.person).filter(Boolean), ...riders])) {
    at.set(name, { x: 1e6, z: 1e6 });
    S.add({ id: `folk:${name}`, x: 0, z: 0, near: C.folk.near, at: () => at.get(name), levels: [{ load: () => kit.person(name), jobs: () => [...primeJobs(renderer, () => kit.dressed.people.get(name).scene, scene, camera), () => { here.add(name); return name; }] }] });
  }
  const wearing = new Map(), close = new Set(); if (kit?.sewn && sewn) for (const key of Object.keys(SEWN.sets)) { // sewn clothes, when someone near wears them
    wearing.set(key, { x: 1e6, z: 1e6 });
    S.add({ id: `sewn:${key}`, x: 0, z: 0, near: SEWN.near, priority: key === SEWN.first ? 20 : 1, at: () => wearing.get(key), levels: [
      { load: () => kit.sewn.load(key), jobs: () => sewn.jobs(kit, key, (get) => primeJobs(renderer, get, scene, camera)) },
      ...(kit.sewn.fine(key) ? [{ near: SEWN.close, load: () => kit.sewn.load(key, { near: true }), jobs: () => [() => { close.add(key); }, ...sewn.near(kit, key, (t) => renderer.initTexture(t))], free: () => { close.delete(key); kit.sewn.unload(key, [...close]); } }] : []),
    ] });
  }
  const away = (p, v) => { const dx = p.x - v.x, dz = p.z - v.z; return Math.hypot(dx, dz) > C.folk.showFrom || dx * v.dirX + dz * v.dirZ < 0; };
  return {
    S,
    /** Each frame, before the people are drawn. v: { x, z, y, vx, vz, dirX, dirZ, fov }. people: the walkers now. Returns those who may be drawn. */
    walkers(people, v) {
      if (failed) return people; // no period clothes at all: the casual looks, as before
      for (const p of at.values()) p.x = p.z = 1e6;
      for (const h of homes) { if (Math.hypot(h.x - v.x, h.z - v.z) < C.other.near) for (const n of h.people) { const a = at.get(n); if (a) { a.x = v.x; a.z = v.z; } } } // whoever is at home behind the door you are coming to
      for (const p of people) { const a = at.get(p.person); if (a && Math.hypot(p.x - v.x, p.z - v.z) < Math.hypot(a.x - v.x, a.z - v.z)) { a.x = p.x; a.z = p.z; } }
      walkers = people.filter((p) => { if (shown.has(p.id)) return true; if (!here.has(p.person) || !away(p, v)) return false; shown.add(p.id); return true; }); return walkers;
    },
    /** Who wears what now, and where: whose clothes come first. */
    wearers(people, v) { for (const a of wearing.values()) a.x = a.z = 1e6; for (const p of people) { const a = wearing.get(p.outfit); if (a && !p.boarded && !p.escaped && Math.hypot(p.x - v.x, p.z - v.z) < Math.hypot(a.x - v.x, a.z - v.z)) { a.x = p.x; a.z = p.z; } } },
    update(v, dt) { S.update(v, dt); },
    /** is this townsperson's body here? */
    has: (person) => here.has(person),
  };
}

/** Behind the loading screen: everything the first view needs, on the GPU. show: groups hidden now that play will show at a moment's notice. */
export async function primeFirstView({ renderer, scene, camera, show = [] }) {
  const hid = []; for (const g of show) g.traverse((o) => { if (!o.visible) { hid.push(o); o.visible = true; } });
  let p; try { p = renderer.compileAsync(scene, camera); } finally { for (const o of hid) o.visible = false; }
  await p;
}

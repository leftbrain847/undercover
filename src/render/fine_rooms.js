// The rooms as they are seen up close: 3D_engine's room shell (mouldings, set-in windows and doors, panelling), its indoor surfaces and a light baked for
// each room (scripts/bake_rooms.mjs -> data/light/). The plain room built at the start (rooms.js) still owns the walk grid, the spots and the furniture; this takes
// its walls' place once the pictures have come down (streaming.js). Pure of loading: the caller hands in decoded pictures.
import * as THREE from 'three';
import { roomShellSteps } from '../../vendor/3d_engine/room_shell.js';
import { roomLight, litByMap, litByAir } from '../../vendor/3d_engine/room_light.js';
import { dressRoom } from '../../vendor/3d_engine/room_dressing.js';
import { boxUV } from '../../vendor/3d_engine/box_uv.js';
import { finishesFor, roomMaterial, surfaceTexture, surfacesFor } from '../../vendor/3d_engine/kits/street_1924/rooms/index.js';
import { ROOMS } from './rooms.js';
import { HOUSE_VIEW } from './house_view.js';

export const FINE = {
  window: { w: 1.1, sill: 0.85, top: 2.5 },
  // room -> its finish, how its walls and ceiling are made, and its lamps' strength (all of them together)
  rooms: {
    tribunal: { finish: 'tribunal', style: { panel: 1.2, ceiling: 'coffer' }, curtain: true, leaf: 'open', power: 5 },
    jail: { finish: 'jail', style: { panel: 1.15, wallSlotLow: 'panel', ceiling: 'beam', cornice: false }, window: { w: 0.7, sill: 1.95, top: 2.55, bare: true, iron: true }, leaf: 'open', power: 3 },
    dining: { finish: 'dining', style: { panel: 0.95, picture: 2.72, ceiling: 'coffer' }, curtain: true, leaf: 'open', power: 4.6 },
    kitchen: { finish: 'kitchen', style: { panel: 1.5, wallSlotLow: 'panel', ceiling: 'beam', cornice: false }, leaf: null, power: 3.4 },
    telegraph: { finish: 'telegraph', style: { panel: 1.05, ceiling: 'plain' }, leaf: 'open', power: 3.6 },
    barracks: { finish: 'barracks', style: { panel: 1.1, wallSlotLow: 'panel', ceiling: 'beam', cornice: false }, leaf: 'open', power: 3.2 },
    cards: { finish: 'saloon', style: { panel: 1.05, picture: 2.7, ceiling: 'plain' }, leaf: 'open', power: 3 },
    quarters: { finish: 'quarters', style: { panel: 0.95, picture: 2.72, ceiling: 'plain' }, curtain: true, leaf: 'open', power: 3.6 },
  },
  furniture: { wood: { tex: 'mahogany', color: '#ffffff' }, trim: { tex: 'mahogany', color: '#ffe2c4' }, metal: { color: '#6a665e', rough: 0.42, metal: 0.9 }, fabric: null, goods: null, ceiling: null, glass: { glass: true } }, // null: the room's own colour, plain
  byMap: new Set(['wall', 'panel', 'trim', 'floor', 'ceiling', 'cornice', 'reveal']), overhead: new Set(['ceiling', 'beam', 'cornice']), // lit by the light map; hidden when the camera is above the ceiling
  sconcePower: 0.35, lamp: { r: 0.12, up: 0.55 }, chandelier: { r: 0.3, y: 0.62 },
};

/** The shell a drawn room gets: its door and windows where the engine's plan has them. room: rooms.js makeRoom().room. Pure. */
export function fineSpec(key, room, C = FINE, R = ROOMS) {
  const V = HOUSE_VIEW.rooms[key]; // in the general's house the doors and windows are where the house has them
  const F = C.rooms[key], [w, d] = R.rooms[key].size, W = { ...C.window, ...F.window };
  if (V) return { w, d, h: R.height, doors: V.doors.map((q) => (q.wall === 'front' ? { ...q, u: room.walk.door.x, w: room.walk.door.width } : q)), windows: V.windows.map((q) => ({ ...W, ...q })), style: F.style };
  return { w, d, h: R.height, doors: [{ wall: 'front', u: room.walk.door.x, w: room.walk.door.width, leaf: F.leaf }], windows: (room.windows ?? []).map((q) => ({ wall: q.wall, u: q.u, ...W, curtain: !!F.curtain })), style: F.style };
}

/** Where its light comes from: [{ x, y, z, r, power, up }] in the room's frame. Pure. */
export function fineLamps(key, room, C = FINE, R = ROOMS) {
  const F = C.rooms[key], D = R.rooms[key].dress ?? {}, [w, d] = R.rooms[key].size, h = R.height, out = [];
  if (D.chandeliers) for (const c of D.chandeliers) out.push({ x: c.x, y: h - C.chandelier.y, z: c.z, r: C.chandelier.r, up: 0.1 });
  else room.group.traverse((o) => { if (o.name === 'kit_lamp_lamp') { const m = new THREE.Matrix4(); for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, m); out.push({ x: m.elements[12], y: m.elements[13] - 0.22, z: m.elements[14], ...C.lamp }); } } });
  const n = out.length || 1; for (const l of out) l.power = F.power / n;
  for (const s of D.sconces ?? []) { const side = s.wall === 'left' || s.wall === 'right', hx = w / 2 - 0.33, hz = d / 2 - 0.33; out.push({ x: side ? (s.wall === 'left' ? -hx : hx) : s.u, y: (s.y ?? 1.95) + 0.05, z: side ? s.u : (s.wall === 'back' ? -hz : hz), r: 0.06, power: C.sconcePower, up: 0 }); }
  return out;
}

/** The surfaces a room needs, by name. */
export const fineSurfaces = (key, C = FINE) => key === 'hall' ? [...new Set([...surfacesFor('hall'), ...Object.values(HALL_FINISH).map((f) => f.tex).filter(Boolean)])] : [...new Set([...surfacesFor(C.rooms[key].finish), ...Object.values(C.furniture).map((f) => f?.tex).filter(Boolean)])];

/**
 * Put the fine room in the plain one's place, a step at a time: small functions for the streamer. g: the room's group (rooms.js groups[key]); room: its engine room;
 * maps(name) -> { c, n, r } textures; light: { json, image, way }; env: what glossy things mirror. The last step returns { light, dispose }.
 */
export function fineJobs({ key, g, room, maps, light, env, cut }, C = FINE) {
  const H = new THREE.Group(); H.name = 'fine'; H.visible = false; const made = [], F = finishesFor(C.rooms[key].finish); const S = roomShellSteps(fineSpec(key, room)); let shell = null, L = null;
  const own = (m, slot) => { m.envMap = env; if (cut) m.clippingPlanes = cut; (C.byMap.has(slot) ? litByMap : litByAir)(m, L); made.push(m); return m; };
  const add = (geo, m, name) => { const o = new THREE.Mesh(geo, m); o.name = name; o.userData.fine = true; H.add(o); return o; };
  const plain = g.children.filter((o) => /^(floor|ceiling|windows|wall_.*|dressing_floor)$/.test(o.name)), swap = []; // what the shell replaces
  return [
    ...S.steps, () => { shell = S.result(); g.add(H); },
    () => { L = roomLight(light.json, light.image, light.way); L.place(g); },
    () => { // pictures, wall lights and rugs again, for the new walls
      const D = ROOMS.rooms[key].dress ?? {}, fake = { size: room.size, door: room.door, windows: room.windows, group: H };
      dressRoom(fake, { pictures: D.pictures, sconces: D.sconces, rugs: D.rugs, brass: D.brass, skirting: false });
      for (const o of H.children) { o.userData.fine = true; o.castShadow = false; if (o.name.includes('_lit')) { if (cut) o.material.clippingPlanes = cut; made.push(o.material); } else own(o.material, 'dressing'); }
    },
    ...['floor', 'wall', 'panel', 'trim', 'ceiling', 'beam', 'cornice', 'reveal', 'frame', 'leaf', 'metal', 'curtain', 'glass'].map((slot) => () => {
      const geo = shell.geometry[slot]; if (!geo) return; const f = F[slot], m = roomMaterial(THREE, f, f.tex ? maps(f.tex) : null); if (slot === 'curtain') m.side = THREE.DoubleSide;
      if (slot === 'glass') { if (cut) m.clippingPlanes = cut; m.envMap = env; made.push(m); } else own(m, slot); add(geo, m, C.overhead.has(slot) ? `dressing_ceiling_${slot}` : `fine_${slot}`);
    }),
    () => { // the furniture: the same shapes, in real wood and the room's own light
      const wear = (o) => { const slot = o.name.split('_').at(-1), was = o.material, S = C.furniture[slot], f = S ?? { color: `#${was.color.getHexString()}`, rough: 0.8 }; if (slot === 'lamp') return; const m = roomMaterial(THREE, f, f.tex ? maps(f.tex) : null); if (f.tex) boxUV(o.geometry, 1); own(m, 'furniture'); swap.push({ mesh: o, material: m }); };
      for (const o of g.children) if (o.isMesh && (o.name.startsWith('kit_') || o.name.startsWith('dressing_ceiling') && !o.userData.fine && !o.name.includes('_lit')) ) if (o.name.startsWith('kit_')) wear(o); else { own(o.material, 'dressing'); o.material.needsUpdate = true; }
    },
    () => ({ lights: [L], swap, plain, made, show() { H.visible = true; for (const q of swap) q.mesh.material = q.material; for (const o of plain) o.visible = false; g.userData.fine = true; }, dispose() { for (const q of swap) if (q.was) q.mesh.material = q.was; H.removeFromParent(); H.traverse((o) => o.geometry?.dispose()); for (const o of plain) o.visible = true; g.userData.fine = false; for (const m of made) m.dispose(); L.dispose(); } }),
  ];
}

const paint = (tex, color = '#ffffff', o = {}) => ({ tex, color, ...o });
/** What the hall's own pieces are made of (house_view.js); its walls take the 'hall' finish. */
export const HALL_FINISH = { tread: paint('mahogany'), riser: paint('painted_wood', '#efe6d4'), string: paint('painted_wood', '#efe6d4'), rail: paint('mahogany'), baluster: paint('painted_wood', '#efe6d4'), newel: paint('mahogany'), carpet: { color: '#7a1c22', rough: 0.96 }, rod: { color: '#c9a04a', rough: 0.3, metal: 1 }, under: paint('plaster', '#e8dcc4'), candle: { color: '#efe6d2', rough: 0.5 }, landing: paint('parquet') };
/** The hall in full: its shapes are there from the start, so this only changes what they are made of. lights: { hall_low, hall_up } each { json, image, way }. */
export function hallJobs({ g, maps, lights, env, cut }, C = FINE) {
  const F = finishesFor('hall'), made = [], swap = [], L = {}, cache = new Map();
  const mat = (part, slot, piece) => {
    const key = `${part}|${slot}|${piece ? 1 : 0}`; if (cache.has(key)) return cache.get(key); const f = (piece && slot === 'floor' ? HALL_FINISH.landing : HALL_FINISH[slot]) ?? F[slot], m = roomMaterial(THREE, f, f.tex ? maps(f.tex) : null);
    if (slot === 'curtain' || slot === 'under') m.side = THREE.DoubleSide; m.envMap = env; if (cut) m.clippingPlanes = cut; if (!f.glass) (C.byMap.has(slot) && !piece ? litByMap : litByAir)(m, L[part]); made.push(m); cache.set(key, m); return m;
  };
  const meshes = []; for (const p of g.children) p.traverse((o) => { if (o.isMesh && o.name !== 'piece_lit') meshes.push([p.name, o]); });
  return [() => { for (const p of g.children) { const q = lights[p.name]; L[p.name] = roomLight(q.json, q.image, q.way); L[p.name].place(p); } },
    ...Array.from({ length: Math.ceil(meshes.length / 5) }, (_, i) => () => { for (const [part, o] of meshes.slice(i * 5, i * 5 + 5)) swap.push({ mesh: o, material: mat(part, o.name.replace(/^(shell|piece)_/, ''), o.name.startsWith('piece_')) }); }),
    () => ({ lights: Object.values(L), swap, plain: [], made, show() { for (const q of swap) q.mesh.material = q.material; g.userData.fine = true; }, dispose() { for (const q of swap) if (q.was) q.mesh.material = q.was; g.userData.fine = false; for (const m of made) m.dispose(); for (const l of Object.values(L)) l.dispose(); } })];
}
export { surfaceTexture };

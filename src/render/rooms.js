// The five finished rooms (J's 0.0.06 queue: "Rooms as finished scenes"), built by 3D_engine's buildInterior() from the
// 1924 kit: tribunal, jail (the warden's office and the cell block in one room), kitchen, dining room. The balcony stays
// on the residence, up in the town. The sim's rooms are zones, so each room is a diorama built far from the town and
// shown one at a time; the engine's room frame has its floor at y = 0, centred on the origin, the door in the +z wall.
// Framing is the engine's roomCameraFit (every corner on a phone screen, portrait or landscape); the people stand at the
// room's own stations (the engine's spots), matched by role or outfit. Pure parts are exported for tests.
import * as THREE from 'three';
import TOWN from '../../data/town.json' with { type: 'json' };
import { buildInterior, registerInteriorKinds } from '../../vendor/3d_engine/interiors.js';
import { interiors as kit1924Interiors } from '../../vendor/3d_engine/kits/1924/index.js';
import { roomCameraFit } from '../../vendor/3d_engine/room_camera.js';
import { buildProp } from '../../vendor/3d_engine/kits/1924/props.js';
import { townWalkable } from '../../vendor/3d_engine/town_walk.js';
import { dressRoom, wallThings } from '../../vendor/3d_engine/room_dressing.js';
import { texturedRoom } from '../../vendor/3d_engine/box_uv.js';
import { TOWN_ROOMS } from '../town/town_rooms.js';
import { placeRoomAt, roomToWorld, worldToRoom } from '../../vendor/3d_engine/roof_lift.js';

/**
 * rooms: one entry per drawn room. kind: the engine's interior kind; size: metres (the game's sizes, which the engine's
 * finished rooms are tuned to); rooms: the sim rooms drawn in it; stations: who stands where, first match wins:
 * [{ spots: [engine spot names, in order], roles?, outfits?, anim?, sim? (only people of this sim room) }];
 * extra: spot names others fall back to. palette: the room's wall, floor and trim colours.
 */
export const ROOMS = {
  more: TOWN_ROOMS, // the town's other buildings (town/town_rooms.js): open to anyone, no part in the story
  origin: { x: -400, z: -400 }, spacing: 40, height: 3.4, seed: 11,
  fit: { fovDeg: 55, pitchDeg: [38, 62], margin: 0.04 }, // roomCameraFit options; aspect comes from the screen
  fadeOpacity: 0.18, // the wall between the camera and the room
  materials: { wood: '#6b4a2e', metal: '#5a5a5a', fabric: '#7a2a2a', glass: '#b8cdd6', goods: '#c9a47a', ceiling: '#e8dcc4', lamp: '#e8b87a', roughness: 0.85 },
  rooms: {
    tribunal: { kind: 'tribunal', size: [12, 9], rooms: ['tribunal_room'], palette: { wall: '#e9dcc4', floor: '#9b6a4a', trim: '#5a3d24' },
      dress: { panel: { h: 1.0, color: '#4e3320', edge: '#6e4a2c' }, rail: '#6e4a2c', curtains: '#6b1f22', rugs: [{ x: 0, z: 1.4, w: 1.9, d: 4.6, color: '#7a2323' }], pictures: [{ wall: 'back', u: 0, y: 2.1, kind: 'portrait', w: 1.0, h: 1.3 }, { wall: 'left', u: 1.6, kind: 'landscape', w: 1.1, h: 0.75 }, { wall: 'right', u: 1.6, kind: 'notice', w: 0.7, h: 0.95 }], sconces: [{ wall: 'back', u: -2.2 }, { wall: 'back', u: 2.2 }], chandeliers: [{ x: 0, z: 0.4, r: 0.7 }] },
      stations: [{ roles: ['target'], spots: ['judge', 'witness', 'accused'], anim: 'sit' }, { roles: ['clerk'], spots: ['clerk'] }, { roles: ['guard', 'escort', 'executioner', 'bodyguard'], spots: ['bailiff', 'accused', 'witness'] }],
      extra: ['accused', 'witness', 'bailiff', 'gallery_0_l_0', 'gallery_0_r_0', 'gallery_0_l_5', 'gallery_0_r_5'] },
    jail: { kind: 'jail_cell', size: [10, 8], rooms: ['jail_office', 'holding_cell'], palette: { wall: '#c7b08a', floor: '#8f8f86', trim: '#4a4a4a' },
      dress: { panel: { h: 1.15, color: '#6d7a6a', edge: '#56624f' }, skirting: '#4c4f48', pictures: [{ wall: 'front', u: -2.6, kind: 'notice', w: 0.5, h: 0.7 }, { wall: 'front', u: -3.4, kind: 'notice', w: 0.45, h: 0.6, y: 1.65 }, { wall: 'front', u: 2.6, kind: 'map', w: 1.2, h: 0.85 }], sconces: [{ wall: 'front', u: 1.4 }], brass: '#5a5a5a' },
      stations: [{ roles: ['prisoner'], spots: ['cell_0', 'cell_1', 'cell_2'], anim: 'sit', sim: 'holding_cell' }, { roles: ['jailer'], spots: ['warden'] }, { roles: ['executioner', 'escort', 'guard'], spots: ['guard', 'cell_1', 'cell_2'] }],
      extra: ['guard', 'cell_2'] },
    dining: { kind: 'dining', size: [10, 7], rooms: ['dining_room'], palette: { wall: '#f2c3c9', floor: '#6b3f2a', trim: '#c9a74a' },
      dress: { panel: { h: 0.85, color: '#e9d6c2', edge: '#c9a74a' }, rail: '#c9a74a', curtains: '#7d2230', rugs: [{ x: 0, z: 0, w: 6.6, d: 3.6, color: '#6e1f2a' }], pictures: [{ wall: 'back', u: 0, kind: 'portrait', w: 1.1, h: 1.35, y: 1.9 }, { wall: 'back', u: -2.6, kind: 'landscape', w: 1.3, h: 0.85 }, { wall: 'back', u: 2.6, kind: 'landscape', w: 1.3, h: 0.85 }, { wall: 'right', u: 0, kind: 'landscape', w: 1.0, h: 0.7 }], sconces: [{ wall: 'back', u: -1.4 }, { wall: 'back', u: 1.4 }, { wall: 'right', u: -2.4 }, { wall: 'right', u: 2.4 }], chandeliers: [{ x: -1.5, z: 0 }, { x: 1.5, z: 0 }] },
      stations: [{ roles: ['target'], spots: ['seat_head', 'seat_l_0', 'seat_r_0', 'seat_l_1', 'seat_r_1'], anim: 'sit' }, { outfits: ['server', 'bus_boy'], spots: ['server'] }, { roles: ['bodyguard'], spots: ['seat_foot', 'seat_l_2', 'seat_r_2'], anim: 'idle' }],
      extra: ['server', 'seat_foot'] },
    kitchen: { kind: 'kitchen', size: [8, 6], rooms: ['kitchen'], palette: { wall: '#f4efe2', floor: '#d9cbb0', trim: '#6aa0b5' },
      dress: { panel: { h: 1.3, color: '#dfe9e6', edge: '#6aa0b5' }, rail: '#6aa0b5', curtains: '#d8c9a0', pictures: [{ wall: 'front', u: -1.35, kind: 'notice', w: 0.45, h: 0.6 }], sconces: [{ wall: 'left', u: 0 }] },
      stations: [{ outfits: ['chef'], spots: ['cook'] }, { outfits: ['line_cook'], spots: ['counter'] }, { outfits: ['bus_boy', 'server'], spots: ['sink'] }],
      extra: ['cook', 'counter', 'sink'] },
    telegraph: { kind: 'telegraph', size: [8, 7], rooms: ['telegraph_office'], palette: { wall: '#cfd3b8', floor: '#8a6446', trim: '#4f5a3c' },
      dress: { panel: { h: 1.05, color: '#5d6a48', edge: '#47523a' }, rail: '#47523a', curtains: '#8a7a4a', pictures: [{ wall: 'left', u: 0.2, kind: 'map', w: 1.5, h: 1.05, y: 1.8 }, { wall: 'right', u: -1, kind: 'notice', w: 0.6, h: 0.8 }], sconces: [{ wall: 'right', u: 0.6 }] },
      stations: [{ roles: ['telegraphist'], spots: ['operator'], anim: 'sit' }], extra: ['window', 'sorter', 'waiting'] },
    barracks: { kind: 'barracks', size: [9, 7], rooms: ['barracks'], palette: { wall: '#c9b48e', floor: '#8a6a48', trim: '#4d5140' },
      dress: { panel: { h: 1.1, color: '#6b7055', edge: '#53583f' }, skirting: '#3f4334', pictures: [{ wall: 'front', u: 2.6, kind: 'notice', w: 0.6, h: 0.8 }, { wall: 'front', u: -2.8, kind: 'portrait', w: 0.7, h: 0.9 }], brass: '#5a5a5a', sconces: [{ wall: 'front', u: 1.5 }] },
      stations: [{ roles: ['off_duty'], spots: ['mess_a', 'mess_b'], anim: 'sit' }], extra: ['corporal'] },
    cards: { kind: 'card_room', size: [8, 7], rooms: ['card_room'], palette: { wall: '#6d2f34', floor: '#5a3826', trim: '#b08a3c', goods: '#2f6b45' },
      dress: { panel: { h: 1.0, color: '#4a2c1e', edge: '#b08a3c' }, rail: '#b08a3c', rugs: [{ x: 0, z: 0.4, w: 4.4, d: 3.4, color: '#2f4a3a', inner: '#24382c' }], pictures: [{ wall: 'left', u: 0, kind: 'landscape', w: 1.2, h: 0.8 }, { wall: 'right', u: 1.2, kind: 'portrait', w: 0.8, h: 1.0 }], sconces: [{ wall: 'left', u: -1.6 }, { wall: 'left', u: 1.6 }, { wall: 'right', u: 0 }] },
      stations: [{ roles: ['card_player'], spots: ['player_0', 'player_2', 'player_1', 'player_3'], anim: 'sit' }, { roles: ['barman'], spots: ['barman'] }], extra: ['onlooker', 'player_1', 'player_3'] },
    quarters: { kind: 'quarters', size: [8, 7], rooms: ['general_quarters'], palette: { wall: '#7f93a0', floor: '#6b4329', trim: '#c9a24a', fabric: '#6e1f2a', goods: '#3d5a3f' },
      dress: { panel: { h: 0.95, color: '#ddd3bd', edge: '#c9a24a' }, rail: '#c9a24a', curtains: '#5a1a22', rugs: [{ x: 0, z: 0.6, w: 4.6, d: 2.6, color: '#23364a', inner: '#6e1f2a' }], pictures: [{ wall: 'back', u: 0, kind: 'portrait', w: 1.2, h: 1.5, y: 2.0 }, { wall: 'front', u: 2.6, kind: 'map', w: 1.3, h: 0.95 }], sconces: [{ wall: 'back', u: -1.3 }, { wall: 'back', u: 1.3 }], chandeliers: [{ x: 0, z: 0.6, r: 0.5 }] },
      stations: [{ roles: ['target'], spots: ['commander', 'visitor'], anim: 'sit' }], extra: ['visitor', 'map'] },
  },
  // the street kit's surfaces indoors (surfaces.js binds them once decoded): slot -> { tex, metres, gain }; a room's own `tex` wins
  tex: { wall: { tex: 'painted_plaster_wall', metres: 3, gain: 1.35 }, floor: { tex: 'worn_planks', metres: 2.2, gain: 2.1 }, wood: { tex: 'worn_planks', metres: 1.6, gain: 2.4 }, ceiling: { tex: 'painted_plaster_wall', metres: 3.5, gain: 1.3 } },
  cut: 0.24, // how far (m) inside a room's outer edge the cutaway starts, when the camera is out past a wall
  hangAt: 0.6, // a wall fainter than this hides what hangs on it
  pan: { room: 'kitchen', spot: 'counter', y: 0.92, dx: -0.3, itemId: 'frying_pan' }, // the frying pan you can pick up, on the counter
  sit: new Set(['sit']), // spot verbs drawn seated
};

const every = new WeakMap();
/** The story's rooms and the town's other buildings, by key. */
export function allRooms(C = ROOMS) { if (!C.more) return C.rooms; if (!every.has(C)) every.set(C, { ...C.rooms, ...C.more }); return every.get(C); }

let registered = false;
function ensureKit() { if (!registered) { registerInteriorKinds(kit1924Interiors.kinds || {}, kit1924Interiors); registered = true; } }

/** Which drawn room a sim room is in (null: no interior, e.g. the balcony). */
export function interiorOf(room, C = ROOMS) {
  if (!room) return null;
  for (const [k, r] of Object.entries(allRooms(C))) if (r.rooms.includes(room)) return k;
  return null;
}

export function originOf(key, C = ROOMS) {
  const i = Object.keys(allRooms(C)).indexOf(key);
  return { x: C.origin.x + i * C.spacing, z: C.origin.z };
}

/** The engine's materials for a room: flat colours per slot, one set each (walls clone theirs so each can fade alone). */
function materialsFor(R, C) {
  const M = { ...C.materials, ...R.palette }, out = {};
  for (const slot of ['wall', 'floor', 'ceiling', 'trim', 'wood', 'metal', 'fabric', 'goods']) out[slot] = new THREE.MeshStandardMaterial({ color: M[slot], roughness: M.roughness });
  out.glass = new THREE.MeshStandardMaterial({ color: M.glass, roughness: 0.2, transparent: true, opacity: 0.35 });
  out.lamp = new THREE.MeshStandardMaterial({ color: M.lamp, emissive: M.lamp, emissiveIntensity: 0.75 });
  return out;
}

/** The engine room for a key (not placed): { room, mats }. Same seed, same room. */
export function makeRoom(key, C = ROOMS, device = 'phone') {
  ensureKit();
  const R = allRooms(C)[key], mats = materialsFor(R, C);
  const room = buildInterior(R.kind, { w: R.size[0], d: R.size[1], h: C.height, device, variant: R.variant }, mats, R.seed ?? C.seed);
  return { room, mats };
}

/** The spot a station stands on: { x, z, heading, anim } in room coordinates. */
function standAt(spot, anim, C = ROOMS) {
  const at = (C.sit.has(spot.verb) || anim === 'sit') && spot.seat ? spot.seat : spot; // someone drawn sitting is on the chair, whatever the chair is for
  return { x: at.x, z: at.z, heading: spot.heading, anim: anim ?? (C.sit.has(spot.verb) ? 'sit' : 'idle') };
}

/**
 * Give people in a room their stations: the first station matching a person's role or outfit (and sim room) takes
 * its first free spot; the rest take the room's other spots, then open floor. spots: the engine room's spots;
 * walk: its walk data (for the open-floor fallback). Returns the people with x, z, heading, anim in room coordinates.
 */
export function stations(key, people, spots, walk, C = ROOMS) {
  const R = allRooms(C)[key], by = new Map(spots.map((s) => [s.name, s])), used = new Set(), out = [];
  const place = (p, st, name) => { used.add(name); const s = standAt(by.get(name), st?.anim, C); out.push({ ...p, ...s, anim: p.anim === 'down' || !p.alive || !p.conscious ? 'down' : p.seized ? 'seized' : s.anim }); };
  const rest = [];
  for (const p of people) {
    let done = false;
    for (const st of R.stations) {
      if (!(st.roles?.includes(p.role) || st.outfits?.includes(p.outfit)) || (st.sim && st.sim !== p.room)) continue;
      const name = st.spots.find((n) => by.has(n) && !used.has(n)); if (name) { place(p, st, name); done = true; break; }
    }
    if (!done) rest.push(p);
  }
  for (const p of rest) {
    const name = R.extra.find((n) => by.has(n) && !used.has(n));
    if (name) { place(p, null, name); continue; }
    // open floor: the first free cell of a ring round the middle
    const ring = [[0, 0.8], [0.9, 0], [-0.9, 0], [0, -0.8], [1.6, 0.8], [-1.6, 0.8], [1.6, -0.8], [-1.6, -0.8]].find(([x, z]) => walk?.grid && townWalkable(walk.grid, x, z) && !out.some((o) => Math.hypot(o.x - x, o.z - z) < 0.7));
    const [x, z] = ring ?? [0, 0];
    out.push({ ...p, x, z, heading: 0, anim: p.anim === 'down' || !p.alive || !p.conscious ? 'down' : p.seized ? 'seized' : 'idle' });
  }
  return out;
}

/** The doors to other rooms (data/town.json passages), each on the wall its spot is nearest: [{ wall, u }]. Pure. */
export function innerDoors(key, C = ROOMS, passages = TOWN.passages ?? []) {
  const R = allRooms(C)[key], [w, d] = R.size;
  return passages.filter((q) => R.rooms.includes(q.from)).map(({ at: [x, z] }) => { const gap = { left: x + w / 2, right: w / 2 - x, back: z + d / 2, front: d / 2 - z }, wall = Object.keys(gap).sort((a, b) => gap[a] - gap[b])[0]; return { wall, u: wall === 'left' || wall === 'right' ? z : x, ...(R.dress?.door ?? {}) }; });
}

/** Build every room (hidden); o.hall: () => { group, room } the general's hall as one more room (house_view.js); o.lazy: none yet, each when build(key) is called (main.js streams them in as you come near). Returns { groups, rooms, show(key|null), camera(key, aspect), player(key), seat(key, people), walls(key) }. */
export function buildRooms(C0 = ROOMS, o = {}) {
  const C = o.hall ? { ...C0, rooms: { ...C0.rooms, hall: { size: [11.5, 7], rooms: ['hall'], stations: [], extra: [], middle: { x: -2.75, z: -3.5 }, tall: 8.4 } } } : C0; // the hall's frame is the house's: its middle is not at its origin
  const groups = {}, built = {}, fits = new Map(), at = {}; // at: where each room stands (originOf until placeAt moves it to its building's door)
  const cutX = new THREE.Plane(new THREE.Vector3(1, 0, 0), 1e6), cutZ = new THREE.Plane(new THREE.Vector3(0, 0, 1), 1e6); // the cutaway (view)
  const frame = (key) => (at[key] ??= { ...originOf(key, C), turn: 0, y: 0 });
  let surf = null; const after = [], makeHall = o.hall;
  const build = (k) => {
    if (built[k]) return groups[k]; if (k === 'hall') return keep(k, makeHall()); const R = allRooms(C)[k], { room } = makeRoom(k, C), g = room.group, o = frame(k);
    g.userData.walls = {}; g.userData.size = R.size;
    for (const side of ['back', 'left', 'right', 'front']) {
      const m = g.getObjectByName(`wall_${side}`); if (!m) continue;
      m.material = m.material.clone(); g.userData.walls[`${k}:${side}`] = m; // each wall fades on its own
    }
    g.getObjectByName('ceiling').visible = false; // the camera looks down into the room; view() shows it when the camera is under it
    dressRoom(room, { ...R.dress, doors: innerDoors(k, C) }); if (R.dress?.chandeliers) for (const o of [...g.children]) if (o.name.startsWith('kit_lamp')) o.removeFromParent(); // chandeliers instead of the plain bulbs
    g.position.set(o.x, o.y, o.z); g.rotation.y = o.turn; g.visible = false;
    if (k === C.pan.room) {
      const spot = room.spots.find((s) => s.name === C.pan.spot), pan = buildProp(THREE, 'frying_pan');
      pan.position.set(spot.x + C.pan.dx, C.pan.y, spot.z); pan.userData.itemId = C.pan.itemId; g.add(pan); g.userData.pan = pan;
    }
    g.traverse((o) => { if (o.isMesh) o.material.clippingPlanes = [cutX, cutZ]; });
    groups[k] = g; built[k] = room; if (surf) dressIn(k, surf); for (const f of after) f(k, g); g.updateMatrixWorld(true); return g;
  };
  const keep = (k, { group: g, room }) => { const f = frame(k); g.userData.walls = {}; g.userData.size = allRooms(C)[k].size; g.position.set(f.x, f.y, f.z); g.rotation.y = f.turn; g.visible = false; g.traverse((q) => { if (q.isMesh) q.material.clippingPlanes = [cutX, cutZ]; }); groups[k] = g; built[k] = room; g.userData.textured = null; for (const q of after) q(k, g); g.updateMatrixWorld(true); return g; };
  const dressIn = (k, surfaces) => { const g = groups[k], waits = [];
    const T = { ...C.tex, ...allRooms(C)[k].tex }, seen = new Set(); texturedRoom(g, Object.fromEntries(Object.entries(T).map(([s, t]) => [s, t.metres])));
    g.traverse((o) => { if (!o.isMesh || o.name.startsWith('dressing')) return; const slot = o.name.startsWith('wall_') ? 'wall' : o.name.startsWith('kit_') ? o.name.split('_').at(-1) : o.name, t = T[slot]; if (t && !seen.has(o.material)) { seen.add(o.material); waits.push(surfaces.bind(o.material, t.tex, { tint: `#${o.material.color.getHexString()}`, gain: t.gain })); } });
    g.userData.textured = Promise.all(waits); };
  if (!o.lazy) for (const k of Object.keys(C.rooms)) build(k);
  return {
    groups, rooms: built, frame, build, cut: [cutX, cutZ], fine: new Map(), /* rooms dressed in full (fine_rooms.js), by key */ keys: Object.keys(o.lazy ? allRooms(C) : C.rooms),
    /** f(key, group) for every room, now or once it is built (stage.js takes its lights, main.js puts it in the scene). */
    each(f) { after.push(f); for (const k of Object.keys(groups)) f(k, groups[k]); }, size: (key) => allRooms(C)[key].size,
    /** Stand a room in its building: its door meets the building's (door: { x, z, heading outward }), its floor at y. */
    placeAt(key, door, y = 0) { this.stand(key, { ...placeRoomAt({ door, size: { w: allRooms(C)[key].size[0], d: allRooms(C)[key].size[1] } }), y }); },
    /** Stand a room at a place of its own: { x, z, turn, y } in the world. */
    stand(key, f) {
      at[key] = f; fits.clear();
      const g = groups[key]; if (g) { g.position.set(f.x, f.y ?? 0, f.z); g.rotation.y = f.turn; g.updateMatrixWorld(true); }
    },
    /** the middle of a room's floor, in the world */
    middle(key) { const w = roomToWorld(frame(key), allRooms(C)[key].middle ?? { x: 0, z: 0 }); return { x: w.x, z: w.z, y: frame(key).y ?? 0 }; },
    toRoom: (key, p) => worldToRoom(frame(key), p), toWorld: (key, p) => roomToWorld(frame(key), p),
    /** the camera's height above a room's floor: under the ceiling it is a room with a ceiling, over it the ceiling, its lamps and chandeliers go; faded walls drop their pictures */
    view(key, eye, seen = [key]) {
      const g = groups[key]; if (!g) return; const f = frame(key), mid = this.middle(key), M = allRooms(C)[key].middle ?? { x: 0, z: 0 };
      // a camera outside a wall: everything from that wall outward is cut away, so nothing stands between it and the room
      const e0 = worldToRoom(f, eye), e = { x: e0.x - M.x, z: e0.z - M.z }, [w, d] = allRooms(C)[key].size, a = roomToWorld({ ...f, x: 0, z: 0 }, { x: 1, z: 0 }), b = roomToWorld({ ...f, x: 0, z: 0 }, { x: 0, z: 1 });
      const plane = (p, n, off, half) => { const s = Math.sign(off), out = Math.abs(off) > half - C.cut; p.normal.set(-n.x * s, 0, -n.z * s); p.constant = out ? half - C.cut + (n.x * mid.x + n.z * mid.z) * s : 1e6; };
      plane(cutX, a, e.x || 1, w / 2); plane(cutZ, b, e.z || 1, d / 2);
      for (const k of seen) { const g = groups[k]; if (!g || k === 'hall') continue; const under = eye.y - (frame(k).y ?? 0) < C.height - 0.15;
      for (const o of g.userData.fine ? [...g.children, ...g.getObjectByName('fine').children] : g.children) if (o.name === 'ceiling' && !g.userData.fine || o.name.startsWith('dressing_ceiling') || o.name.startsWith('kit_lamp')) o.visible = under;
      wallThings(g, (w) => !w.material.transparent || w.material.opacity > C.hangAt); }
    },
    /** nothing of the rooms is drawn on the far side of a wall: at: a point on it, n: which way the room is (until the next view()) */
    trim(at, n) { cutZ.normal.set(n.x, 0, n.z); cutZ.constant = -(n.x * at.x + n.z * at.z); },
    /** give the rooms their textures: surfaces: surfaces.js createSurfaces() */
    texture(surfaces) {
      surf = surfaces; for (const k of Object.keys(groups)) if (k !== 'hall') dressIn(k, surfaces);
    },
    /** is a place in the street inside this room's walls? (rooms are bigger than some buildings) */
    covers(key, p) { const q0 = worldToRoom(frame(key), p), M = allRooms(C)[key].middle ?? { x: 0, z: 0 }, q = { x: q0.x - M.x, z: q0.z - M.z }, [w, d] = allRooms(C)[key].size; return Math.abs(q.x) < w / 2 + 0.4 && Math.abs(q.z) < d / 2 + 0.4; },
    show(key) { const on = [].concat(key ?? []); for (const k of on) build(k); for (const [k, g] of Object.entries(groups)) g.visible = on.includes(k); }, // a room, or the rooms that can be seen from where you are
    /** the engine's fit for a screen shape: { eye, look, yaw, nearWall } in town coordinates (the whole room on screen) */
    camera(key, aspect = 9 / 19.5) {
      const id = `${key}:${aspect.toFixed(3)}`;
      if (!fits.has(id)) { const R = allRooms(C)[key], f = roomCameraFit({ w: R.size[0], d: R.size[1] }, { ...C.fit, aspect, wallHeight: C.height }), o = originOf(key, C); fits.set(id, { eye: { x: o.x + f.pos.x, y: f.pos.y, z: o.z + f.pos.z }, look: { x: o.x + f.look.x, y: f.look.y, z: o.z + f.look.z }, yaw: f.yaw, nearWall: f.nearWall, fill: f.fill }); }
      return fits.get(id);
    },
    /** where the player stands on entering: just inside the door, facing in */
    /** where the hero is drawn: the sim's spot in the room (`at`, room frame), else just inside the door */
    player(key, spot = null, heading = Math.PI) { build(key); const f = frame(key), w = roomToWorld(f, spot ?? built[key].walk.door.inside); return { x: w.x, z: w.z, heading: (spot ? heading : Math.PI) + f.turn }; },
    /** people placed at the room's stations, in town coordinates */
    seat(key, people) { build(key); const f = frame(key); return stations(key, people, built[key].spots, built[key].walk, C).map((p) => ({ ...p, ...roomToWorld(f, p), heading: p.heading + f.turn, ...(f.y ? { y: f.y } : {}) })); },
    /** the room's walls as see-through walls in town coordinates (the front wall is one id: it has a door gap) */
    walls(key) {
      build(key); const f = frame(key), h = C.height;
      return built[key].walk.walls.map((s) => { const a = roomToWorld(f, { x: s.x0, z: s.z0 }), b = roomToWorld(f, { x: s.x1, z: s.z1 }); return { id: `${key}:${s.id.startsWith('front') ? 'front' : s.id}`, x0: a.x, z0: a.z, x1: b.x, z1: b.z, h, base: f.y ?? 0 }; });
    },
  };
}

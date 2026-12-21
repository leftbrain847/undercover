// The five finished rooms (J's 0.0.06 queue: "Rooms as finished scenes"), built by 3D_engine's buildInterior() from the
// 1924 kit: tribunal, jail (the warden's office and the cell block in one room), kitchen, dining room. The balcony stays
// on the residence, up in the town. The sim's rooms are zones, so each room is a diorama built far from the town and
// shown one at a time; the engine's room frame has its floor at y = 0, centred on the origin, the door in the +z wall.
// Framing is the engine's roomCameraFit (every corner on a phone screen, portrait or landscape); the people stand at the
// room's own stations (the engine's spots), matched by role or outfit. Pure parts are exported for tests.
import * as THREE from 'three';
import { buildInterior, registerInteriorKinds } from '../../vendor/3d_engine/interiors.js';
import { interiors as kit1924Interiors } from '../../vendor/3d_engine/kits/1924/interiors.js';
import { roomCameraFit } from '../../vendor/3d_engine/room_camera.js';
import { buildProp } from '../../vendor/3d_engine/kits/1924/props.js';
import { townWalkable } from '../../vendor/3d_engine/town_walk.js';

/**
 * rooms: one entry per drawn room. kind: the engine's interior kind; size: metres (the game's sizes, which the engine's
 * finished rooms are tuned to); rooms: the sim rooms drawn in it; stations: who stands where, first match wins:
 * [{ spots: [engine spot names, in order], roles?, outfits?, anim?, sim? (only people of this sim room) }];
 * extra: spot names others fall back to. palette: the room's wall, floor and trim colours.
 */
export const ROOMS = {
  origin: { x: -400, z: -400 }, spacing: 40, height: 3.4, seed: 11,
  fit: { fovDeg: 55, pitchDeg: [38, 62], margin: 0.04 }, // roomCameraFit options; aspect comes from the screen
  fadeOpacity: 0.18, // the wall between the camera and the room
  materials: { wood: '#6b4a2e', metal: '#5a5a5a', fabric: '#7a2a2a', glass: '#b8cdd6', goods: '#c9a47a', ceiling: '#e8dcc4', lamp: '#fff0d0', roughness: 0.85 },
  rooms: {
    tribunal: { kind: 'tribunal', size: [12, 9], rooms: ['tribunal_room'], palette: { wall: '#e9dcc4', floor: '#9b6a4a', trim: '#5a3d24' },
      stations: [{ roles: ['target'], spots: ['judge', 'witness', 'accused'], anim: 'sit' }, { roles: ['clerk'], spots: ['clerk'] }, { roles: ['guard', 'escort', 'executioner', 'bodyguard'], spots: ['bailiff', 'accused', 'witness'] }],
      extra: ['accused', 'witness', 'bailiff', 'gallery_0_l_0', 'gallery_0_r_0', 'gallery_0_l_5', 'gallery_0_r_5'] },
    jail: { kind: 'jail_cell', size: [10, 8], rooms: ['jail_office', 'holding_cell'], palette: { wall: '#c7b08a', floor: '#8f8f86', trim: '#4a4a4a' },
      stations: [{ roles: ['prisoner'], spots: ['cell_0', 'cell_1', 'cell_2'], anim: 'sit', sim: 'holding_cell' }, { roles: ['jailer'], spots: ['warden'] }, { roles: ['executioner', 'escort', 'guard'], spots: ['guard', 'cell_1', 'cell_2'] }],
      extra: ['guard', 'cell_2'] },
    dining: { kind: 'dining', size: [10, 7], rooms: ['dining_room'], palette: { wall: '#f2c3c9', floor: '#6b3f2a', trim: '#c9a74a' },
      stations: [{ roles: ['target'], spots: ['seat_head', 'seat_l_0', 'seat_r_0', 'seat_l_1', 'seat_r_1'], anim: 'sit' }, { outfits: ['server', 'bus_boy'], spots: ['server'] }, { roles: ['bodyguard'], spots: ['seat_foot', 'seat_l_2', 'seat_r_2'], anim: 'idle' }],
      extra: ['server', 'seat_foot'] },
    kitchen: { kind: 'kitchen', size: [8, 6], rooms: ['kitchen'], palette: { wall: '#f4efe2', floor: '#d9cbb0', trim: '#6aa0b5' },
      stations: [{ outfits: ['chef'], spots: ['cook'] }, { outfits: ['line_cook'], spots: ['counter'] }, { outfits: ['bus_boy', 'server'], spots: ['sink'] }],
      extra: ['cook', 'counter', 'sink'] },
  },
  pan: { room: 'kitchen', spot: 'counter', y: 0.92, dx: -0.3, itemId: 'frying_pan' }, // the frying pan you can pick up, on the counter
  sit: new Set(['sit']), // spot verbs drawn seated
};

let registered = false;
function ensureKit() { if (!registered) { registerInteriorKinds(kit1924Interiors.kinds || {}, kit1924Interiors); registered = true; } }

/** Which drawn room a sim room is in (null: no interior, e.g. the balcony). */
export function interiorOf(room, C = ROOMS) {
  if (!room) return null;
  for (const [k, r] of Object.entries(C.rooms)) if (r.rooms.includes(room)) return k;
  return null;
}

export function originOf(key, C = ROOMS) {
  const i = Object.keys(C.rooms).indexOf(key);
  return { x: C.origin.x + i * C.spacing, z: C.origin.z };
}

/** The engine's materials for a room: flat colours per slot, one set each (walls clone theirs so each can fade alone). */
function materialsFor(R, C) {
  const M = { ...C.materials, ...R.palette }, out = {};
  for (const slot of ['wall', 'floor', 'ceiling', 'trim', 'wood', 'metal', 'fabric', 'goods']) out[slot] = new THREE.MeshStandardMaterial({ color: M[slot], roughness: M.roughness });
  out.glass = new THREE.MeshStandardMaterial({ color: M.glass, roughness: 0.2, transparent: true, opacity: 0.35 });
  out.lamp = new THREE.MeshStandardMaterial({ color: M.lamp, emissive: M.lamp, emissiveIntensity: 1.2 });
  return out;
}

/** The engine room for a key (not placed): { room, mats }. Same seed, same room. */
export function makeRoom(key, C = ROOMS, device = 'phone') {
  ensureKit();
  const R = C.rooms[key], mats = materialsFor(R, C);
  const room = buildInterior(R.kind, { w: R.size[0], d: R.size[1], h: C.height, device }, mats, C.seed);
  return { room, mats };
}

/** The spot a station stands on: { x, z, heading, anim } in room coordinates. */
function standAt(spot, anim, C = ROOMS) {
  const at = C.sit.has(spot.verb) && spot.seat ? spot.seat : spot;
  return { x: at.x, z: at.z, heading: spot.heading, anim: anim ?? (C.sit.has(spot.verb) ? 'sit' : 'idle') };
}

/**
 * Give people in a room their stations: the first station matching a person's role or outfit (and sim room) takes
 * its first free spot; the rest take the room's other spots, then open floor. spots: the engine room's spots;
 * walk: its walk data (for the open-floor fallback). Returns the people with x, z, heading, anim in room coordinates.
 */
export function stations(key, people, spots, walk, C = ROOMS) {
  const R = C.rooms[key], by = new Map(spots.map((s) => [s.name, s])), used = new Set(), out = [];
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

/** Build every room (hidden). Returns { groups, rooms, show(key|null), camera(key, aspect), player(key), seat(key, people), walls(key) }. */
export function buildRooms(C = ROOMS) {
  const groups = {}, built = {}, fits = new Map();
  for (const [k, R] of Object.entries(C.rooms)) {
    const { room } = makeRoom(k, C), g = room.group, o = originOf(k, C);
    g.userData.walls = {};
    for (const side of ['back', 'left', 'right', 'front']) {
      const m = g.getObjectByName(`wall_${side}`); if (!m) continue;
      m.material = m.material.clone(); g.userData.walls[`${k}:${side}`] = m; // each wall fades on its own
    }
    const ceil = g.getObjectByName('ceiling'); if (ceil) ceil.visible = false; // the camera looks down into the room
    g.position.set(o.x, 0, o.z); g.visible = false;
    if (k === C.pan.room) {
      const spot = room.spots.find((s) => s.name === C.pan.spot), pan = buildProp(THREE, 'frying_pan');
      pan.position.set(spot.x + C.pan.dx, C.pan.y, spot.z); pan.userData.itemId = C.pan.itemId; g.add(pan); g.userData.pan = pan;
    }
    groups[k] = g; built[k] = room;
  }
  return {
    groups, rooms: built,
    show(key) { for (const [k, g] of Object.entries(groups)) g.visible = k === key; },
    /** the engine's fit for a screen shape: { eye, look, yaw, nearWall } in town coordinates (the whole room on screen) */
    camera(key, aspect = 9 / 19.5) {
      const id = `${key}:${aspect.toFixed(3)}`;
      if (!fits.has(id)) { const R = C.rooms[key], f = roomCameraFit({ w: R.size[0], d: R.size[1] }, { ...C.fit, aspect, wallHeight: C.height }), o = originOf(key, C); fits.set(id, { eye: { x: o.x + f.pos.x, y: f.pos.y, z: o.z + f.pos.z }, look: { x: o.x + f.look.x, y: f.look.y, z: o.z + f.look.z }, yaw: f.yaw, nearWall: f.nearWall, fill: f.fill }); }
      return fits.get(id);
    },
    /** where the player stands on entering: just inside the door, facing in */
    /** where the hero is drawn: the sim's spot in the room (`at`, room frame), else just inside the door */
    player(key, at = null, heading = Math.PI) { const o = originOf(key, C), d = at ?? built[key].walk.door.inside; return { x: o.x + d.x, z: o.z + d.z, heading: at ? heading : Math.PI }; },
    /** people placed at the room's stations, in town coordinates */
    seat(key, people) { const o = originOf(key, C); return stations(key, people, built[key].spots, built[key].walk, C).map((p) => ({ ...p, x: o.x + p.x, z: o.z + p.z })); },
    /** the room's walls as see-through walls in town coordinates (the front wall is one id: it has a door gap) */
    walls(key) {
      const o = originOf(key, C), h = C.height;
      return built[key].walk.walls.map((s) => ({ id: `${key}:${s.id.startsWith('front') ? 'front' : s.id}`, x0: o.x + s.x0, z0: o.z + s.z0, x1: o.x + s.x1, z1: o.z + s.z1, h, base: 0 }));
    },
  };
}

// The four interiors: tribunal room, jail (office + cell), dining room, kitchen. Rooms in the sim are zones (the
// player stands at the door; moving leaves), so each interior is a diorama: an open-topped room seen from above,
// with the people in it standing or sitting at its slots. Built away from the town; one is shown at a time.
import * as THREE from 'three';
import { createBuilder } from './geo.js';
import { furniture as F, itemModel } from './props3d.js';
import { makeSign } from './town3d.js';

// x across, z toward the door (+z); the door is in the middle of the +z wall. slot: [x, z, heading, anim, roles?]
export const INTERIORS = {
  origin: { x: -400, z: -400 }, spacing: 40, height: 3.4,
  cam: { up: 8.5, back: 6.5, margin: 0.6 },
  rooms: {
    tribunal: { rooms: ['tribunal_room'], w: 12, d: 9, floor: '#9b6a4a', wall: '#e9dcc4', trim: '#5a3d24',
      sign: 'TRIBUNAL MILITAR', slots: [[0, -2.6, 0, 'sit', ['target']], [-1.6, -2.6, 0, 'sit', ['target']], [1.6, -2.6, 0, 'sit', ['target']], [-4.5, -1.5, Math.PI / 2, 'idle', ['clerk']], [5.2, -3.5, -Math.PI / 2, 'idle'], [-5.2, -3.5, Math.PI / 2, 'idle'], [3.5, 1.5, Math.PI, 'idle'], [-3.5, 1.5, Math.PI, 'idle']],
      player: [0, 3.2, Math.PI] },
    jail: { rooms: ['jail_office', 'holding_cell'], w: 10, d: 8, floor: '#8f8f86', wall: '#c7b08a', trim: '#4a4a4a',
      sign: 'CÁRCEL MUNICIPAL', slots: [[-3.2, -2.6, 0, 'sit', ['prisoner'], 'holding_cell'], [1.8, 0, Math.PI, 'sit', ['jailer']], [3.5, -1.5, -Math.PI / 2, 'smoke', ['escort']], [2.5, -2.5, Math.PI, 'idle', ['escort']], [0.5, -2.8, Math.PI / 2, 'idle', ['executioner']], [3.8, 1.8, Math.PI, 'idle']],
      player: [1, 2.8, Math.PI] },
    dining: { rooms: ['dining_room'], w: 10, d: 7, floor: '#6b3f2a', wall: '#f2c3c9', trim: '#c9a74a',
      sign: null, slots: [[0, -2.2, 0, 'sit', ['target']], [-1.2, -0.6, Math.PI / 2, 'sit', ['target']], [1.2, -0.6, -Math.PI / 2, 'sit', ['target']], [-3.8, -2.6, Math.PI / 4, 'idle', ['bodyguard']], [3.8, -2.6, -Math.PI / 4, 'idle', ['bodyguard']], [3.2, 1.6, Math.PI, 'idle', ['staff']], [-3.2, 1.6, Math.PI, 'idle']],
      player: [0, 2.6, Math.PI] },
    kitchen: { rooms: ['kitchen'], w: 8, d: 6, floor: '#d9cbb0', wall: '#f4efe2', trim: '#6aa0b5',
      sign: null, slots: [[-2.5, -1.6, 0, 'idle', ['staff']], [0.6, -1.6, 0, 'idle', ['staff']], [2.6, 0.2, -Math.PI / 2, 'idle', ['staff']], [-1.6, 0.8, Math.PI / 2, 'idle'], [1.4, 1.5, Math.PI, 'idle']],
      player: [0, 2.3, Math.PI] },
  },
};

/** Which interior a sim room is drawn in (null: no interior, e.g. the balcony). */
export function interiorOf(room, C = INTERIORS) {
  if (!room) return null;
  for (const [k, r] of Object.entries(C.rooms)) if (r.rooms.includes(room)) return k;
  return null;
}

/** Give the people in an interior its slots: role matches first (and the slot's own sim room), then any free slot. */
export function seat(key, people, C = INTERIORS) {
  const R = C.rooms[key], o = originOf(key, C), free = R.slots.map((s, i) => i), out = [];
  const take = (p, i) => { free.splice(free.indexOf(i), 1); const s = R.slots[i]; out.push({ ...p, x: o.x + s[0], z: o.z + s[1], heading: s[2], anim: p.anim === 'down' || !p.alive || !p.conscious ? 'down' : p.seized ? 'seized' : s[3] }); };
  const rest = [];
  for (const p of people) {
    const i = free.find((i) => R.slots[i][4]?.includes(p.role) && (!R.slots[i][5] || R.slots[i][5] === p.room));
    if (i != null) take(p, i); else rest.push(p);
  }
  for (const p of rest) {
    const i = free.find((i) => !R.slots[i][5] || R.slots[i][5] === p.room);
    if (i != null) take(p, i); else out.push({ ...p, x: o.x, z: o.z, heading: 0 }); // more people than slots: the middle
  }
  return out;
}

export function originOf(key, C = INTERIORS) {
  const i = Object.keys(C.rooms).indexOf(key);
  return { x: C.origin.x + i * C.spacing, z: C.origin.z };
}

/** The floor (into B) and the four walls, each into its own builder so the camera can see through it (see_through.js). */
function shell(B, R, H) {
  const { w, d } = R, t = 0.25, wall = {};
  for (const id of ['back', 'left', 'right', 'front']) wall[id] = createBuilder();
  B.flat(-w / 2, -d / 2, w / 2, d / 2, 0.01, R.floor);
  wall.back.block(0, 0, -d / 2 - t / 2, w + 2 * t, H, t, R.wall);
  for (const s of [-1, 1]) wall[s < 0 ? 'left' : 'right'].block(s * (w / 2 + t / 2), 0, 0, t, H, d, R.wall);
  for (const s of [-1, 1]) wall.front.block(s * (w / 4 + 0.6), 0, d / 2 + t / 2, w / 2 - 1.2, 1.0, t, R.wall); // low front wall, door gap in the middle
  wall.back.block(0, 0, -d / 2 + 0.01, w, 0.18, 0.04, R.trim);
  for (const s of [-1, 1]) wall[s < 0 ? 'left' : 'right'].block(s * (w / 2 - 0.01), 0, 0, 0.04, 0.18, d, R.trim);
  return wall;
}

/** A room's walls as see-through walls in town coordinates: { id: '<room>:back' ..., x0, z0, x1, z1, h }. Pure. */
export function roomWalls(key, C = INTERIORS) {
  const R = C.rooms[key], o = originOf(key, C), w = R.w / 2, d = R.d / 2, H = C.height;
  const seg = (id, ax, az, bx, bz, h) => ({ id: `${key}:${id}`, x0: o.x + ax, z0: o.z + az, x1: o.x + bx, z1: o.z + bz, h, base: 0 });
  return [seg('back', -w, -d, w, -d, H), seg('left', -w, -d, -w, d, H), seg('right', w, -d, w, d, H), seg('front', -w, d, w, d, 1.0)];
}

const BUILD = {
  tribunal(B, R) {
    F.bench(B, 0, -2.0, 6.5);
    F.table(B, -4.5, -0.5, 1.4, 0.8); F.chair(B, -4.5, -1.1, 0);
    for (let row = 0; row < 2; row++) for (const s of [-1, 1]) B.block(s * 2.6, 0, 1.0 + row * 1.2, 3.2, 0.45, 0.4, '#6b4a2e');
    B.block(3.8, 0, -0.5, 1.2, 1.1, 1.0, '#5a3d24'); // witness box
    F.portrait(B, 0, 2.4, -R.d / 2 + 0.05, 1.3, 1.5);
    for (const s of [-1, 1]) { B.cyl(s * 2.3, 0, -R.d / 2 + 0.3, 0.05, 0.05, 2.8, '#c9a74a', 6); [ '#2f6b3a', '#f2d04a', '#b3302c' ].forEach((c, i) => B.block(s * 2.3 + 0.45, 2.3 - i * 0.3, -R.d / 2 + 0.3, 0.8, 0.3, 0.03, c)); }
    B.cyl(0.8, 0.78, -2.0, 0.08, 0.06, 0.06, '#5a3d24', 8); // gavel block
  },
  jail(B, R) {
    // the cell: west third behind bars, with a cell door
    const cx = -R.w / 2 + 3.3;
    for (let i = 0; i <= 18; i++) { const z = -R.d / 2 + (i * R.d * 0.72) / 18; B.block(cx, 0, z, 0.05, 2.6, 0.05, '#2f2f2f'); }
    B.block(cx, 2.5, -R.d / 2 + R.d * 0.36, 0.08, 0.1, R.d * 0.72, '#2f2f2f');
    F.bars(B, -R.w / 2 + 1.65, -R.d / 2 + R.d * 0.72, 3.3, 2.6); // front of the cell, the cell door
    B.block(-R.w / 2 + 2.6, 1.0, -R.d / 2 + R.d * 0.72 + 0.06, 0.15, 0.25, 0.1, '#c9a74a'); // lock
    F.cot(B, -R.w / 2 + 0.7, -2.0); B.block(-R.w / 2 + 2.6, 0, -R.d / 2 + 0.5, 0.4, 0.35, 0.4, '#7a7a6a');
    // the office
    F.table(B, 1.8, -0.8, 1.8, 0.9); F.chair(B, 1.8, -0.1, Math.PI);
    F.pistol(B, 1.4, -0.9); B.block(2.2, 0.78, -0.9, 0.4, 0.04, 0.3, '#efe6d2');
    F.rifleRack(B, 3.2, -R.d / 2 + 0.2);
    F.crate(B, R.w / 2 - 0.6, 1.8); F.crate(B, R.w / 2 - 0.6, 2.6, 0.55);
    B.cyl(4.6, 1.6, -R.d / 2 + 0.1, 0.25, 0.25, 0.05, '#c9a74a', 10); // key ring hook
  },
  dining(B, R) {
    F.table(B, 0, -0.6, 1.6, 4.0, '#5a3020'); F.cloth(B, 0, -0.6, 1.6, 4.0);
    for (let i = 0; i < 4; i++) for (const s of [-1, 1]) { F.chair(B, s * 1.2, -2.1 + i * 1.0, -s * Math.PI / 2, '#7a2a2a'); F.place(B, s * 0.5, -2.1 + i * 1.0); }
    F.chair(B, 0, -2.9, 0, '#c9a74a'); F.place(B, 0, -2.4);
    F.chandelier(B, 0, -0.6);
    F.portrait(B, 0, 2.2, -R.d / 2 + 0.05, 1.4, 1.8);
    B.block(-R.w / 2 + 0.4, 0, 0, 0.6, 1.0, 2.0, '#5a3020'); // sideboard
    for (let i = 0; i < 3; i++) B.cyl(-R.w / 2 + 0.4, 1.0, -0.6 + i * 0.6, 0.05, 0.05, 0.3, '#5a1f2a', 8); // wine
  },
  kitchen(B, R) {
    F.stove(B, -2.0, -R.d / 2 + 0.5); F.pot(B, -2.3, -R.d / 2 + 0.5);
    F.counter(B, 1.2, -R.d / 2 + 0.45, 3.4, 0.8);
    F.counter(B, 0, 0.2, 2.2, 1.0);
    for (let i = 0; i < 4; i++) B.cyl(-0.8 + i * 0.5, 0.95, 0.2, 0.1, 0.12, 0.12, ['#d9873a', '#c9302c', '#e9e1cf', '#7f9a4a'][i], 8);
    for (let i = 0; i < 4; i++) B.cyl(R.w / 2 - 1.5 + (i % 2) * 0.5, 1.8, -R.d / 2 + 0.15, 0.12, 0.12, 0.02, '#5a5a5a', 10); // pans on the wall
    F.crate(B, R.w / 2 - 0.5, 1.4); F.crate(B, R.w / 2 - 0.5, 2.15, 0.6); F.crate(B, R.w / 2 - 1.2, 2.2, 0.5);
    B.block(R.w / 2 - 0.3, 0, -0.8, 0.5, 2.1, 1.0, '#7a5434'); // larder
  },
};

/** Build every interior (hidden). Returns { groups, show(key|null) }. */
export function buildInteriors(C = INTERIORS) {
  const groups = {}, mat = new THREE.MeshLambertMaterial({ vertexColors: true });
  for (const [k, R] of Object.entries(C.rooms)) {
    const B = createBuilder(), wall = shell(B, R, C.height); BUILD[k](B, R);
    const g = new THREE.Group(); g.add(B.mesh(mat));
    g.userData.walls = {}; for (const [id, WB] of Object.entries(wall)) { const m = WB.mesh(mat.clone()); g.add(m); g.userData.walls[`${k}:${id}`] = m; }
    if (R.sign && typeof document !== 'undefined') { const s = makeSign(R.sign, 4, 0.6, '#3b2f28'); s.position.set(0, C.height - 0.4, -R.d / 2 + 0.15); g.userData.walls[`${k}:back`].add(s); } // fades with its wall
    if (k === 'kitchen') { const pan = itemModel('melee'); pan.position.set(1.0, 0.93, -R.d / 2 + 0.45); pan.userData.itemId = 'frying_pan'; g.add(pan); g.userData.pan = pan; }
    const o = originOf(k, C); g.position.set(o.x, 0, o.z); g.visible = false;
    const light = new THREE.PointLight('#ffe3b0', 18, 14); light.position.set(0, C.height - 0.2, 0); g.add(light);
    groups[k] = g;
  }
  return {
    groups,
    show(key) { for (const [k, g] of Object.entries(groups)) g.visible = k === key; },
    /** the fixed camera for an interior: { eye, look } */
    camera(key, aspect = 1, fovDeg = 55) {
      const o = originOf(key, C), R = C.rooms[key], look = { x: o.x, y: 0.6, z: o.z - 0.2 };
      // far enough that the whole room's width fits the screen (portrait phones need more distance)
      const hfov = 2 * Math.atan(Math.tan((fovDeg * Math.PI) / 360) * aspect), need = (R.w / 2 + C.cam.margin) / Math.tan(hfov / 2) + R.d / 2;
      const base = Math.hypot(C.cam.up, R.d / 2 + C.cam.back), k = Math.max(1, need / base);
      return { eye: { x: o.x, y: look.y + (C.cam.up - look.y) * k, z: look.z + (o.z + R.d / 2 + C.cam.back - look.z) * k }, look };
    },
    /** where the player stands in an interior */
    player(key) { const o = originOf(key, C), p = C.rooms[key].player; return { x: o.x + p[0], z: o.z + p[1], heading: p[2] }; },
  };
}

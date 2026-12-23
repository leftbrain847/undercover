// What the general's house looks like where it is one place (src/town/house.js): the hall with its staircase, the landing over it, and how the rooms round them stand in
// the building. The rooms themselves are rooms.js and fine_rooms.js; this adds the hall as one more room beside them and draws people where they are in the house.
import * as THREE from 'three';
import { roomShell } from '../../vendor/3d_engine/room_shell.js';
import { staircase } from '../../vendor/3d_engine/staircase.js';
import { roomToWorld, worldToRoom } from '../../vendor/3d_engine/roof_lift.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { boxUV } from '../../vendor/3d_engine/box_uv.js';
import { HOUSE, frameOf, houseFloors, inHouse } from '../town/house.js';
import { interiorOf } from './rooms.js';

const H = HOUSE, U0 = H.upper;
export const HOUSE_VIEW = {
  under: 0.3, // the upper floor's thickness, m
  inner: 0.16, // how far a door between two rooms is set into each side of the wall
  drawn: { hall: 'hall', kitchen: 'kitchen', dining_room: 'dining', general_quarters: 'quarters' }, // sim room -> drawn room
  // each part of the hall is a shell of its own with its own baked light: at: its middle in the house, and its floor
  parts: {
    hall_low: { at: { x: -2.75, y: 0, z: -3.5 }, spec: { w: 11.5, d: 7, h: 5, doors: [{ wall: 'front', u: 2.75, w: 1.3, h: 2.6, leaf: 'open', hinge: 1 }, { wall: 'back', u: 1.75, deep: 0.16 }], windows: [{ wall: 'front', u: -0.35, curtain: true, w: 1.2, sill: 0.8, top: 2.7 }, { wall: 'front', u: -4.25, w: 1.3, sill: 3.3, top: 4.6 }, { wall: 'right', u: -1.9, w: 1.2, sill: 0.8, top: 2.7, curtain: true }], style: { panel: 1.1, ceiling: 'none', cornice: false } } },
    hall_up: { at: { x: -6.25, y: U0, z: -3.5 }, spec: { w: 4.5, d: 7, h: 3.4, noFloor: true, doors: [{ wall: 'back', u: -1.75, deep: 0.16 }, { wall: 'right', u: -1.5, deep: 0.16 }], windows: [{ wall: 'front', u: 0.9, curtain: true }, { wall: 'left', u: -2.4 }], style: { panel: 1.0, ceiling: 'plain' } } },
  },
  lamps: [{ x: -0.6, y: 3.7, z: -3.2, r: 0.32, power: 5.2, up: 0.1 }, { x: -6.6, y: 7.2, z: -3.4, r: 0.26, power: 3.6, up: 0.1 }, { x: -4.1, y: 2.0, z: -6.7, r: 0.06, power: 0.35, up: 0 }, { x: 2.7, y: 2.0, z: -5.4, r: 0.06, power: 0.35, up: 0 }],
  chandeliers: [{ x: -0.6, y: 3.7, z: -3.2, top: 4.7, r: 0.62, arms: 8 }, { x: -6.6, y: 7.2, z: -3.4, top: 8.4, r: 0.5, arms: 6 }],
  // the doors and windows the rooms get where they stand (their walls towards the hall are inside walls now)
  rooms: {
    kitchen: { doors: [{ wall: 'front', u: 0, deep: 0.16 }], windows: [{ wall: 'back', u: -1.2, sill: 1.15, top: 2.5 }, { wall: 'left', u: -1.1, sill: 1.05, top: 2.5 }, { wall: 'right', u: -1.55, sill: 1.15, top: 2.5 }] },
    dining: { doors: [{ wall: 'front', u: 0, deep: 0.16 }, { wall: 'right', u: -1.3, w: 1.2, h: 2.5, leaf: 'open' }], windows: [{ wall: 'left', u: -1.68, curtain: true }, { wall: 'left', u: 1.68, curtain: true }, { wall: 'right', u: 2.2, curtain: true }] },
    quarters: { doors: [{ wall: 'front', u: 0, deep: 0.16 }], windows: [{ wall: 'left', u: -1.68, curtain: true }, { wall: 'left', u: 1.68, curtain: true }, { wall: 'right', u: -1.68, curtain: true }] },
  },
  see: { low: ['hall', 'kitchen'], high: ['hall', 'dining', 'quarters'], kitchen: ['kitchen', 'hall'], dining: ['dining', 'hall'], quarters: ['quarters', 'hall'] }, // what is drawn from where you stand
};

/** The parts of the hall that are not a plain room: slabs, stairs, the closed-in space under them, chandeliers. slot -> geometry, in the house's frame; low and high apart. */
export function hallPieces(C = HOUSE_VIEW) {
  const S = H.stairs, F = houseFloors(), P = F.stairs, W = S.width / 2, y1 = U0 - C.under, x0 = H.hall.x0 + H.wall, zN = H.hall.z0 + H.wall, zS = H.hall.z1 - H.wall, wx = S.x + W + 0.07, wz = S.z - 0.02, xm = H.landing.x1, zl = S.z + P.run1;
  const out = { low: {}, high: {} }, add = (level, slot, g) => { const q = g.index ? g.toNonIndexed() : g; (out[level][slot] ??= []).push(q); }, box = (ax, ay, az, bx, by, bz) => boxUV(new THREE.BoxGeometry(bx - ax, by - ay, bz - az).translate((ax + bx) / 2, (ay + by) / 2, (az + bz) / 2), 1);
  const plate = (y, up, ax, az, bx, bz) => { const g = new THREE.PlaneGeometry(bx - ax, bz - az).rotateX(up ? -Math.PI / 2 : Math.PI / 2).translate((ax + bx) / 2, y, (az + bz) / 2); return boxUV(g, 1); };
  for (const [ax, az, bx, bz] of [[x0, zN, xm, wz], [wx, wz, xm, zS]]) add('high', 'floor', plate(U0, true, ax, az, bx, bz)); // the landing, round the well
  for (const [ax, az, bx, bz] of [[xm, zN, H.hall.x1 - H.wall, zS], [x0, zN, xm, wz], [wx, wz, xm, zS]]) add('low', 'ceiling', plate(y1, false, ax, az, bx, bz));
  add('high', 'trim', box(x0, y1 - 0.02, wz - 0.0, wx, U0 + 0.012, wz + 0.05)); add('high', 'trim', box(wx - 0.05, y1 - 0.02, wz, wx, U0 + 0.012, zS)); // the edge of the well
  for (let k = 0; k <= 5; k++) { const x = xm + 0.1 + k * 1.33; add('low', 'beam', box(x - 0.09, y1 - 0.2, zN, x + 0.09, y1, zS)); } for (const z of [zN, zS]) add('low', 'beam', box(xm, y1 - 0.2, Math.min(z, z < -3 ? z + 0.18 : z - 0.18), H.hall.x1 - H.wall, y1, Math.max(z, z < -3 ? z + 0.18 : z - 0.18)));
  const st = staircase({ rise: U0, width: S.width, turn: S.turn, galleries: [{ from: [wx - S.x - 0.03, zS - S.z - 0.05], to: [wx - S.x - 0.03, wz - S.z], y: U0 }, { from: [wx - S.x - 0.03, wz - S.z + 0.02], to: [P.off + W + 0.02, wz - S.z + 0.02], y: U0 }] }, S.C);
  for (const [slot, g] of Object.entries(st.geometry)) add('low', slot, g.translate(S.x, 0, S.z));
  // under the stairs it is closed in: a panelled side to the hall, plaster between the flights, and a cupboard door at the end
  const tri = (x, pts, nx, slot) => { const s = new THREE.Shape(pts.map(([z, y]) => new THREE.Vector2(z, y))), g = new THREE.ShapeGeometry(s); g.rotateY(-Math.PI / 2); if (nx > 0) { const q = g.index; for (let i = 0; i < q.count; i += 3) { const a = q.getX(i); q.setX(i, q.getX(i + 1)); q.setX(i + 1, a); } g.attributes.normal.array.forEach((v, i, a) => { a[i] = -v; }); } g.translate(x, 0, 0); g.computeVertexNormals(); return add('low', slot, boxUV(g, 1)); };
  const hS = S.C.string.h; tri(S.x + W + 0.012, [[S.z + 0.35, 0], [zS, 0], [zS, U0 / 2 - 0.24], [zl, U0 / 2 - 0.24], [zl, U0 / 2 - hS + 0.02], [S.z + 0.35, 0.02]], 1, 'panel'); tri(S.x - W - 0.02, [[S.z, 0], [S.z, y1], [zl, U0 / 2 - hS + 0.1], [zl, U0 / 2 - 0.3]], 1, 'wall');
  add('low', 'wall', box(x0, 0, S.z - 0.03, S.x - W - 0.02, y1, S.z + 0.02)); const dx = (x0 + S.x - W) / 2; add('low', 'leaf', box(dx - 0.42, 0.01, S.z - 0.075, dx + 0.42, 2.05, S.z - 0.03)); for (const [u0, v0, u1, v1] of [[-0.32, 0.2, 0.32, 0.9], [-0.32, 1.05, 0.32, 1.92]]) add('low', 'leaf', box(dx + u0, v0, S.z - 0.092, dx + u1, v1, S.z - 0.07));
  for (const [a, b, c, d] of [[-0.53, 0, -0.42, 2.17], [0.42, 0, 0.53, 2.17], [-0.42, 2.05, 0.42, 2.17]]) add('low', 'trim', box(dx + a, b, S.z - 0.085, dx + c, d, S.z - 0.02)); add('low', 'metal', new THREE.SphereGeometry(0.03, 10, 8).translate(dx + 0.34, 1.0, S.z - 0.13));
  for (const q of C.chandeliers) { const lvl = q.y > U0 ? 'high' : 'low', n = q.arms, put = (g) => add(lvl, 'metal', g), y = q.y - 0.12; put(new THREE.CylinderGeometry(0.012, 0.012, q.top - y, 6).translate(q.x, (q.top + y) / 2, q.z)); put(new THREE.CylinderGeometry(0.09, 0.05, 0.05, 14).translate(q.x, q.top - 0.025, q.z)); put(new THREE.LatheGeometry([[0, -0.2], [0.03, -0.18], [0.07, -0.12], [0.05, -0.06], [0.025, 0], [0.045, 0.06], [0.02, 0.12], [0.03, 0.2], [0, 0.22]].map(([a, b]) => new THREE.Vector2(a, b)), 14).translate(q.x, y, q.z));
    for (let k = 0; k < n; k++) { const a = (k / n) * Math.PI * 2, cx = Math.cos(a), cz = Math.sin(a), c = new THREE.CatmullRomCurve3([[0.03, -0.02], [q.r * 0.35, -0.12], [q.r * 0.75, -0.1], [q.r, 0.02]].map(([r, v]) => new THREE.Vector3(q.x + cx * r, y + v, q.z + cz * r))); put(new THREE.TubeGeometry(c, 10, 0.009, 5)); put(new THREE.CylinderGeometry(0.036, 0.018, 0.03, 10).translate(q.x + cx * q.r, y + 0.03, q.z + cz * q.r)); add(lvl, 'candle', new THREE.CylinderGeometry(0.011, 0.012, 0.09, 8).translate(q.x + cx * q.r, y + 0.09, q.z + cz * q.r)); add(lvl, 'lit', new THREE.SphereGeometry(0.02, 8, 6).scale(0.75, 1.7, 0.75).translate(q.x + cx * q.r, y + 0.165, q.z + cz * q.r)); } }
  const done = (o) => Object.fromEntries(Object.entries(o).map(([s, l]) => [s, mergeGeometries(l.map((g) => { for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k); return g; }))])); return { low: done(out.low), high: done(out.high) };
}

const PLAIN = { wall: '#e8cfa4', panel: '#5b381f', trim: '#5b381f', floor: '#d8c6a0', ceiling: '#f0e6d2', cornice: '#efe5d2', beam: '#7a5a3e', reveal: '#efe5d2', frame: '#e9e2d0', leaf: '#5b381f', metal: '#b08d4a', curtain: '#6b1f22', glass: '#cfdde2', tread: '#6b4326', riser: '#efe6d4', string: '#efe6d4', rail: '#5b381f', baluster: '#efe6d4', newel: '#5b381f', carpet: '#7a1c22', rod: '#c9a04a', under: '#e8dcc4', candle: '#efe6d2', lit: '#ffdca0' };
/** The hall as a room for rooms.js: { room, group }. Plain colours at first; fine_rooms.js gives it its surfaces and light. */
export function buildHall(C = HOUSE_VIEW) {
  const g = new THREE.Group(), mats = new Map(), mat = (s) => { if (!mats.has(s)) { const m = new THREE.MeshStandardMaterial({ color: PLAIN[s], roughness: 0.8 }); if (s === 'glass') Object.assign(m, { transparent: true, opacity: 0.18, depthWrite: false }); if (s === 'curtain' || s === 'under') m.side = THREE.DoubleSide; if (s === 'lit') { m.emissive.set(PLAIN.lit); m.emissiveIntensity = 2.2; } mats.set(s, m); } return mats.get(s); };
  const pieces = hallPieces(C); for (const [name, P] of Object.entries(C.parts)) {
    const part = new THREE.Group(); part.name = name; part.position.set(P.at.x, P.at.y, P.at.z); g.add(part); const own = pieces[name === 'hall_low' ? 'low' : 'high'], shell = roomShell(P.spec); part.userData.atlas = shell.atlas;
    for (const [slot, geo] of Object.entries(shell.geometry)) { const m = new THREE.Mesh(geo, mat(slot)); m.name = `shell_${slot}`; part.add(m); }
    for (const [slot, geo] of Object.entries(own)) { const m = new THREE.Mesh(geo.translate(-P.at.x, -P.at.y, -P.at.z), mat(slot)); m.name = `piece_${slot}`; part.add(m); }
  }
  const door = H.doors.street; return { group: g, room: { group: g, size: { w: 11.5, d: 7 }, spots: [], furniture: [], windows: [], walk: { grid: null, walls: [], door: { x: door.x, z: door.z, width: 1.3, inside: { ...H.inside }, gap: { minX: -0.6, maxX: 0.6, z: 0 }, outside: { x: 0, z: 0.7 } } } } };
}

/** Stand the house's rooms where they belong. door: the building's street door ({ x, z, heading outward }); y: its floor. Returns the house's own place { x, z, turn, y }. */
export function placeHouse(interiors, door, y, C = HOUSE_VIEW) {
  const at = { x: door.x - Math.sin(door.heading) * 0.05, z: door.z - Math.cos(door.heading) * 0.05, turn: door.heading, y };
  for (const [room, key] of Object.entries(C.drawn)) { const F = frameOf(room), p = roomToWorld(at, { x: F.x, z: F.z }); interiors.stand(key, { x: p.x, z: p.z, turn: at.turn + F.turn, y: y + F.y }); }
  return at;
}

/** The scene for someone in the house: as view_state.js sceneOf(). Everyone in a room that is drawn is drawn, wherever he stands. house: placeHouse()'s. */
export function houseScene(s, interiors, house, C = HOUSE_VIEW) {
  const me = s.player, key = C.drawn[me.room], up = me.room === 'hall' ? (me.at?.y ?? 0) > U0 / 2 : null, seen = C.see[me.room === 'hall' ? (up ? 'high' : 'low') : key], out = [];
  for (const [room, k] of Object.entries(C.drawn)) if (seen.includes(k)) { const here = s.people.filter((p) => !p.boarded && !p.escaped && p.room === room && p.id !== me.carrying); if (room !== 'hall') out.push(...interiors.seat(k, here.filter((p) => !p.at))); for (const p of here) if (p.at || room === 'hall') out.push({ ...p, ...inRoom(interiors, k, p.at ?? H.inside, p.heading) }); }
  for (const p of s.people) if (p.id === me.carrying) { const h = me.heading, a = me.at ?? H.inside; out.push({ ...p, ...inRoom(interiors, key, { x: a.x - Math.sin(h) * 0.9, z: a.z - Math.cos(h) * 0.9, y: a.y }, h) }); }
  return { interior: key, seen, people: out, me: null, house: true, spot: inRoom(interiors, key, me.at ?? H.inside, me.heading), high: up };
}
/** A room spot as it is drawn: { x, z, y, heading } in the world. */
export function inRoom(interiors, key, at, heading) { const f = interiors.frame(key), w = roomToWorld(f, at); return { x: w.x, z: w.z, y: (f.y ?? 0) + (at.y ?? 0), heading: heading + f.turn }; }
/** Someone on the balcony, in the world. */
export function onBalcony(house, at, heading) { const w = roomToWorld(house, { x: at.x, z: at.z + 0.9 }); return { x: w.x, z: w.z, y: house.y + U0, heading: heading + house.turn }; }
/** Can someone be drawn standing at (x, z) at height y in the house? */
export function openInHouse(house, y) { const F = houseFloors(); return (x, z) => { const q = worldToRoom(house, { x, z }); return F.stand(q.x, q.z, y - house.y) != null; }; }
export { inHouse, interiorOf };

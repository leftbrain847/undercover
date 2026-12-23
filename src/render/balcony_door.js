// The door between the dining room and the general's balcony stands open, always: the wall outside is cut where the door is, so
// from the balcony you see the room and who is in it, and from the room the balcony, its rail and who is out there.
// From the street, where the room is not drawn, a plain lit recess stands behind the opening.
import * as THREE from 'three';
import { createBuilder } from './geo.js';
import { cutOpening } from '../../vendor/3d_engine/cut_opening.js';
import { worldToRoom } from '../../vendor/3d_engine/roof_lift.js';
import { HOUSE } from '../town/house.js';
import { inRoom, onBalcony } from './house_view.js';

export const BALCONY_DOOR = {
  room: 'dining_room', drawn: 'dining', // the sim's room, and the drawn one
  x: HOUSE.doors.balcony.x, w: 1.2, h: 2.5, from: -4, to: 0.6, // the opening, m: where along the front, its size (house_view.js draws the room's side of it), from how far inside to how far out the building is cut
  behind: { side: 0.12, front: -0.3, back: 0.6, low: 4.9, high: 8.15, wall: '#c98b78' }, // the upper floor's other walls stand inside the room: taken out while you look in from the balcony, m in from the sides, from the front, past the back, and heights
  frame: { side: 0.16, top: 0.2, out: 0.42, color: '#efe0c8', sill: '#cdbb98' }, // the stone round it covers the thickness of the room's wall
  shutter: { w: 0.66, over: 0.18, t: 0.05, color: '#5a3a24', slat: '#6e4a30', slats: 14 }, // folded back flat on the wall each side; the one on the left stands where the old window was, which is cut out with the door
  recess: { deep: 1.6, wall: '#c99a86', floor: '#4f2f1f', ceiling: '#e6d6b8', drape: '#7a1f24' },
  seenFrom: ['dining_room', 'general_quarters', 'hall', 'balcony'], // rooms from which the balcony is drawn
};

/** Put box pieces in a building's frame, measured from its street door: along the front, up, out. */
const placer = (B, d) => (lx, y, lz, w, h, dd, c) => B.block(d.x + Math.sin(d.heading) * lz + Math.cos(d.heading) * lx, y, d.z + Math.cos(d.heading) * lz - Math.sin(d.heading) * lx, w, h, dd, c, d.heading);

/** Cut the door into the house. building: its group; door: built.door; y: the balcony's floor; foot: the building's footprint { w, d }.
 * Returns { frame, recess, flank, plug, left }: meshes in the building's frame; plug: the inner walls to hide while looking in; left: where the house's near side wall is, along the front. */
export function openBalconyDoor(building, door, y, foot, C = BALCONY_DOOR) {
  const hd = door.heading, F = C.frame, R = C.recess, mat = () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 });
const Q = C.shutter, x0 = C.x - C.w / 2 - F.side - Q.w + 0.02, x1 = C.x + C.w / 2;
  const cut = (a, b, y0, y1, z0, z1, keep) => cutOpening(building, { at: { x: door.x + Math.cos(hd) * (a + b) / 2 + Math.sin(hd) * (z0 + z1) / 2, y: (y0 + y1) / 2, z: door.z - Math.sin(hd) * (a + b) / 2 + Math.cos(hd) * (z0 + z1) / 2 }, turn: hd, size: [b - a, y1 - y0, z1 - z0], keep });
  const mid = -(door.x * Math.cos(hd) - door.z * Math.sin(hd)), left = mid - foot.w / 2, V = C.behind; // the building stands about its own middle
  cut(x0, x1, y, y + C.h, C.from, C.to); const { plug } = cut(left + V.side, mid + foot.w / 2 - V.side, V.low, V.high, -foot.d - V.back, V.front, true);
  const A = createBuilder(), put = placer(A, door); for (const s of [-1, 1]) put(C.x + s * (C.w + F.side) / 2, y, F.out / 2, F.side, C.h, F.out, F.color);
  put(C.x, y + C.h, F.out / 2, C.w + F.side * 2, F.top, F.out, F.color); put(C.x, y + C.h + F.top, F.out / 2 + 0.03, C.w + F.side * 2 + 0.16, 0.07, F.out + 0.1, F.color); put(C.x, y, F.out / 2, C.w, 0.025, F.out, F.sill);
  for (const e of [-1, 1]) { const cx = C.x + e * (C.w / 2 + F.side + Q.w / 2 - 0.01), b = 0.07, H = C.h + Q.over; put(cx, y, 0.07, Q.w, H, Q.t, Q.color); for (let i = 0; i < Q.slats; i++) put(cx, y + b * 1.6 + (i * (H - b * 3)) / Q.slats, 0.1, Q.w - b * 2, 0.09, 0.04, Q.slat); for (const q of [-1, 1]) put(cx + q * (Q.w - b) / 2, y, 0.1, b, H, 0.06, Q.color); }
  const B = createBuilder(), rec = placer(B, door), t = 0.05, z = -R.deep / 2; rec(C.x, y, -R.deep, C.w + 0.5, C.h, t, R.wall); rec(C.x, y - t, z, C.w + 0.5, t, R.deep, R.floor); rec(C.x, y + C.h, z, C.w + 0.5, t, R.deep, R.ceiling);
  for (const s of [-1, 1]) { rec(C.x + s * (C.w + 0.5) / 2, y, z, t, C.h, R.deep, R.wall); rec(C.x + s * (C.w / 2 + 0.02), y, -0.12, 0.3, C.h, 0.12, R.drape); }
  const W = createBuilder(); placer(W, door)(left + V.side / 2, V.low, -foot.d / 2, V.side, V.high - V.low + 0.2, foot.d - 0.3, V.wall); // the room is wider than the house: it ends at the house's own side wall
  const flank = W.mesh(mat()); flank.name = 'balcony_door_flank'; flank.visible = false;
  const frame = A.mesh(mat()), recess = B.mesh(mat()); frame.name = 'balcony_door_frame'; recess.name = 'balcony_door_recess'; return { frame, recess, flank, plug, left };
}

/** What is drawn through the door this frame. room: where the hero is; eye: the camera. { room: draw the dining room from outside, balcony: draw the balcony } */
export function throughDoor(room, house, eye, C = BALCONY_DOOR) {
  const z = worldToRoom(house, eye).z; // out in front of the house, or inside its walls
  return { room: room === 'balcony' && z > 0.05, balcony: room == null || (C.seenFrom.includes(room) && (room === 'balcony' || z < 0.05)) };
}

/** Who is seen through the door: those in the dining room from the balcony, those on the balcony from the rooms. As drawn: { x, z, y, heading }. */
export function peopleThrough(s, interiors, house, C = BALCONY_DOOR) {
  const me = s.player, from = me.room, here = (r) => s.people.filter((p) => p.room === r && !p.boarded && !p.escaped && p.id !== me.carrying);
  if (from === 'balcony') { const l = here(C.room); return [...interiors.seat(C.drawn, l.filter((p) => !p.at)), ...l.filter((p) => p.at).map((p) => ({ ...p, ...inRoom(interiors, C.drawn, p.at, p.heading) }))]; }
  return C.seenFrom.includes(from) ? here('balcony').map((p, i) => ({ ...p, ...onBalcony(house, p.at ?? { x: (i - 0.5) * 0.9, z: 0 }, p.heading) })) : [];
}

// The general's house as one place you walk round: the hall and the kitchen below; the landing, the dining room, his quarters and the balcony above, joined by a real
// staircase (3D_engine floors.js, staircase.js). The rooms keep the plans they always had (rooms.js); this says where each stands and what is open between them.
// Pure of rendering. The game's page runs with it (sim config house.on); the older rules and their tests keep the rooms apart, joined by passages.
//
// House frame: origin on the street door's sill, +z out to the street, y up from the ground floor. A room's own frame is the one rooms.js uses; the hall's is the house's.
import { createFloors } from '../../vendor/3d_engine/floors.js';
import { stairPlan, STAIRCASE } from '../../vendor/3d_engine/staircase.js';
import { roomOpen, roomGeometry, seats as roomSeats } from './room_walk.js';

export const HOUSE = {
  place: 'hill', upper: 5.0, wall: 0.15, body: 0.26, // the building; the upper floor's height (the balcony's), m; half a wall; how near a wall you can stand
  hall: { x0: -8.5, x1: 3, z0: -7, z1: 0 }, landing: { x0: -8.5, x1: -4, z0: -7, z1: 0 }, balcony: { x0: -2.5, x1: 2.5, z0: 0, z1: 1.8 },
  rooms: { kitchen: { x: -1, z: -10, turn: 0, y: 0 }, dining_room: { x: -0.5, z: -5, turn: -Math.PI / 2, y: 5.0 }, general_quarters: { x: -8, z: -10.5, turn: 0, y: 5.0 } }, // a room's middle
  stairs: { x: -6.25, z: -5.4, width: 1.3, turn: 'left', C: { ...STAIRCASE, landing: 1.3 } }, // the foot of the first flight
  doors: { street: { x: 0, z: 0, y: 0, along: 'x' }, kitchen: { x: -1, z: -7, y: 0, along: 'x' }, dining: { x: -4, z: -5, y: 5, along: 'z' }, quarters: { x: -8, z: -7, y: 5, along: 'x' }, balcony: { x: 0.8, z: 0, y: 5, along: 'x' } },
  doorHalf: 0.36, doorDeep: 0.62, // how wide the way through a door is each side of its middle, and how far it reaches into both rooms
  solid: [{ x0: 1.55, x1: 2.85, z0: -4.6, z1: -2.4 }, { x0: -4.9, x1: -3.5, z0: -0.7, z1: -0.15 }, { x0: 0.95, x1: 1.55, z0: -6.85, z1: -6.35 }], // things standing in the hall: the settle and table by the east wall, the console, the clock
  inside: { x: 0, z: -0.9, y: 0 }, // just in from the street
};
export const HOUSE_ROOMS = ['hall', 'kitchen', 'dining_room', 'general_quarters', 'balcony'];
export const inHouse = (room) => HOUSE_ROOMS.includes(room);

const turnTo = (at, p) => { const c = Math.cos(at.turn), s = Math.sin(at.turn); return { x: at.x + p.x * c + p.z * s, z: at.z - p.x * s + p.z * c }; }, turnFrom = (at, p) => { const c = Math.cos(at.turn), s = Math.sin(at.turn), dx = p.x - at.x, dz = p.z - at.z; return { x: dx * c - dz * s, z: dx * s + dz * c }; };
const within = (r, x, z, by = 0) => x >= r.x0 + by && x <= r.x1 - by && z >= r.z0 + by && z <= r.z1 - by;
const balconyAt = { x: 0, z: 0.9, turn: 0, y: HOUSE.upper };

/** A room's place in the house: { x, z, turn, y }. */
export const frameOf = (room, H = HOUSE) => (room === 'hall' ? { x: 0, z: 0, turn: 0, y: 0 } : room === 'balcony' ? balconyAt : H.rooms[room]);
/** A spot in a room -> { x, y, z } in the house. */
export const toHouse = (room, at) => { const F = frameOf(room), q = turnTo(F, at); return { x: q.x, y: F.y + (at.y ?? 0), z: q.z }; };
/** Which room a place in the house is, and the spot in that room's own frame: { room, at: { x, z, y? } }. */
export function fromHouse(p, H = HOUSE) {
  const up = p.y > H.upper - 0.2, room = up && p.z > 0.02 ? 'balcony' : !up && p.z < H.hall.z0 ? 'kitchen' : up && p.x > H.landing.x1 ? 'dining_room' : up && p.z < H.landing.z0 ? 'general_quarters' : 'hall', F = frameOf(room), at = turnFrom(F, p); if (room === 'hall') at.y = p.y; return { room, at };
}

let floors = null;
/** The house to walk in (3D_engine floors.js), built once. */
export function houseFloors(H = HOUSE) {
  if (floors) return floors; const P = stairPlan({ rise: H.upper, width: H.stairs.width, turn: H.stairs.turn }, H.stairs.C), S = H.stairs, h = P.h, X = S.x, Z = S.z, W = S.width / 2, zl = Z + P.run1;
  const ramps = [{ x0: X - W, x1: X + W, z0: Z, z1: zl, along: 'z', y0: h / 2, y1: (P.a - 0.5) * h }, { flat: true, x0: X + P.off - W, x1: X + W, z0: zl, z1: zl + P.landing, along: 'z', y0: P.a * h, y1: P.a * h }, { x0: X + P.off - W, x1: X + P.off + W, z0: zl - P.run2, z1: zl, along: 'z', y0: P.rise - h / 2, y1: P.a * h + h / 2 }];
  const well = { x0: X + P.off - W - 0.1, x1: X + W + 0.05, z0: Z, z1: 0 }, b = H.wall + H.body;
  const door = (d, x, z) => { const D = H.doors[d], [u, v] = D.along === 'x' ? [x - D.x, z - D.z] : [z - D.z, x - D.x]; return Math.abs(u) <= H.doorHalf && Math.abs(v) <= H.doorDeep; };
  const room = (k, x, z) => { const q = turnFrom(H.rooms[k], { x, z }), g = roomGeometry(k); return Math.abs(q.x) < g.size[0] / 2 - H.wall && Math.abs(q.z) < g.size[1] / 2 - H.wall && roomOpen(k, q.x, q.z); };
  const blocked = (x, z) => H.solid.some((s) => within(s, x, z, -H.body * 0.8));
  floors = createFloors({
    bounds: { x0: -12.5, z0: -14.5, x1: 4, z1: 2.5 }, ramps,
    floors: [{ y: 0, open: (x, z) => (within(H.hall, x, z, b) && !within(well, x, z, -0.02) && !blocked(x, z)) || door('street', x, z) || door('kitchen', x, z) || room('kitchen', x, z) },
      { y: H.upper, open: (x, z) => (within(H.landing, x, z, b) && !within(well, x, z, -0.05)) || door('dining', x, z) || door('quarters', x, z) || door('balcony', x, z) || room('dining_room', x, z) || room('general_quarters', x, z) || (within(H.balcony, x, z, 0.3) && z > 0.3) }],
  });
  return Object.assign(floors, { stairs: P, well, ramps });
}

/** Where each person in a house room is, as { x, y, z } in the house: walking about (at), or at his station. people: sim people. */
export function housePlaces(people) {
  const out = new Map(), here = people.filter((p) => inHouse(p.room) && !p.boarded && !p.escaped);
  for (const r of ['kitchen', 'dining_room', 'general_quarters']) { const l = here.filter((p) => p.room === r); if (l.length) for (const [id, at] of roomSeats(r, l)) out.set(id, toHouse(r, at)); }
  for (const p of here) if (p.at) out.set(p.id, toHouse(p.room, p.at)); else if (p.room === 'balcony') out.set(p.id, toHouse('balcony', { x: 0, z: 0 })); else if (!out.has(p.id)) out.set(p.id, { ...HOUSE.inside });
  return out;
}

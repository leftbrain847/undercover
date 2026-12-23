// People in the general's house when it is one place (config house.on; src/town/house.js): you walk from room to room and up the stairs, and so do they. A person's room
// is still the room he is in, so who sees whom and what may be done where are the older rules; between rooms he is `at` a spot, walking.
import { HOUSE, inHouse, houseFloors, housePlaces, toHouse, fromHouse } from '../town/house.js';
import { seats, roomGeometry } from '../town/room_walk.js';

export const HOUSE_RUN = { gap: 1.3, again: 0.5, near: 1.2, stairs: 0.72, seatY: 1.4 }; // m a follower keeps behind; s between looking for a fresh way; m from the street door that counts as at it; how much slower a flight is climbed; m of height that is another floor

/** ctx: { C, T, S, player, people, byId, rooms, goStraight, routeTo, say }. */
export function createHouseRun({ C, T, player, people, goStraight, K = HOUSE_RUN }) {
  const F = houseFloors(), flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), door = () => T.door(HOUSE.place), inside = HOUSE.inside;
  const put = (who, p) => { const q = fromHouse(p); who.room = q.room; who.at = q.at; }, spotOf = (p) => (p.at ? toHouse(p.room, p.at) : housePlaces(people).get(p.id) ?? { ...inside });
  const rel = (room, h) => h - (room === 'dining_room' ? HOUSE.rooms.dining_room.turn : 0); // a heading in the house -> in the room's own frame
  /** Where someone will stand in a room: his station as if he were there already. */
  function seatIn(p, room) { if (room === 'hall') return { ...inside, x: -1.8, z: -2.4 }; if (room === 'balcony') return toHouse('balcony', { x: p.role === 'target' ? 0.35 : -0.6, z: 0 }); const at = seats(room, [...people.filter((q) => q !== p && q.room === room && !q.at), { ...p, room, at: null, alive: true, conscious: true }]).get(p.id); return at ? toHouse(room, at) : toHouse(room, { x: 0, z: 0 }); }
  /** Walk along pts; true when he is there. */
  function along(p, k, speed, dt) {
    let left = speed * dt; const me = spotOf(p); while (left > 1e-9 && k.i < k.pts.length) { const q = k.pts[k.i], d = flat(me, q), steep = Math.abs(q.y - me.y) > 0.3 ? K.stairs : 1; if (d <= left * steep + 1e-6) { left -= d / steep; me.x = q.x; me.y = q.y; me.z = q.z; k.i++; continue; } const s = (left * steep) / d; me.y = F.stand(me.x + (q.x - me.x) * s, me.z + (q.z - me.z) * s, me.y) ?? me.y + (q.y - me.y) * s; p.heading = Math.atan2(q.x - me.x, q.z - me.z); me.x += (q.x - me.x) * s; me.z += (q.z - me.z) * s; left = 0; }
    const h = p.heading; put(p, me); p.heading = rel(p.room, h); p.houseHeading = h; return k.i >= k.pts.length;
  }
  const way = (a, b) => F.path(a, b) ?? [a, b];
  const speedOf = (name) => Math.min(C.speed[name] ?? C.speed.walk, C.rooms.speedCap), gaitOf = (name, v) => (v > C.speed.walk * 1.3 ? 'run' : name === 'march' ? 'march' : 'walk');

  return {
    floors: F, has: inHouse, spotOf, places: () => housePlaces(people),
    /** In at the street door and on to a room. */
    enter(p, loc, speed, anim, onArrive) { const d = door(); p.x = d.stand.x; p.z = d.stand.z; p.room = 'hall'; p.at = { x: inside.x, z: inside.z, y: 0 }; this.go(p, loc, speed, anim, onArrive); },
    /** From where he is to a room of the house. */
    go(p, loc, speed, anim, onArrive) { const a = spotOf(p); p.task = { kind: 'house', pts: way(a, seatIn(p, loc)), i: 1, speed, anim, loc, onArrive }; put(p, a); },
    /** Down and out into the street, then `then()`. */
    leave(p, speed, then) { const a = spotOf(p); p.task = { kind: 'house', pts: way(a, { x: 0, y: 0, z: -0.2 }), i: 1, speed, out: true, onArrive: then }; put(p, a); },
    step(p, k, dt) {
      const v = Math.min(p.injured ? C.speed.injured : Infinity, speedOf(k.speed)); p.moving = gaitOf(k.speed, v); if (!along(p, k, v, dt)) return;
      p.moving = null; p.task = null; if (k.out) { const d = door(); p.room = null; p.at = null; p.x = d.stand.x; p.z = d.stand.z; } else { p.room = k.loc; p.at = null; p.anim = k.anim ?? 'idle'; } k.onArrive?.(p);
    },
    /** A bodyguard behind his man, in and out and up the stairs. True when this took care of him. */
    follow(p, L, k, dt) {
      const lead = L.room && inHouse(L.room) ? L : null; if (!lead && !inHouse(p.room)) return false;
      if (!lead) { if (!k.house?.out) k.house = { pts: way(spotOf(p), { x: 0, y: 0, z: -0.2 }), i: 1, out: true }; if (!p.at) put(p, spotOf(p)); p.moving = 'run'; if (along(p, k.house, speedOf('run'), dt)) { const d = door(); p.room = null; p.at = null; p.x = d.stand.x; p.z = d.stand.z; k.house = null; } return true; } // he has gone out: after him
      if (!inHouse(p.room)) { const d = door().stand; p.room = null; if (flat(p, d) > K.near) { goStraight(p, d, C.speed.run, dt); return true; } p.room = 'hall'; p.at = { x: inside.x + (k.offset?.[0] ?? 0) * 0.4, z: inside.z, y: 0 }; p.x = d.x; p.z = d.z; k.house = null; }
      const hang = (k.waitOutside ?? []).includes(L.room), room = hang ? 'dining_room' : L.room, settled = !L.at || hang; if (settled && p.room === room && !p.at) { p.moving = null; return true; }
      const goal = settled ? null : spotOf(L), me = spotOf(p); if (goal && Math.abs(goal.y - me.y) < K.seatY && flat(goal, me) <= K.gap) { p.moving = null; k.house = null; if (!p.at) put(p, me); return true; }
      if (!k.house || k.house.out || k.house.room !== room || (!settled && (k.house.age += dt) > K.again)) { k.house = { pts: way(me, goal ?? seatIn(p, room)), i: 1, age: 0, room, settled }; } if (!p.at) put(p, me);
      const v = goal && flat(goal, me) > K.gap * 2 ? speedOf('run') : speedOf('walk') * 1.12; p.moving = gaitOf('walk', v); if (along(p, k.house, v, dt)) { p.moving = null; if (settled) { p.room = room; p.at = null; p.anim = 'idle'; } k.house = null; } return true;
    },
    /** The player's stick in the house: (ux, uz) in his room's own frame. 'street' when it takes him out of the door. */
    walk(ux, uz, dist) {
      const turn = player.room === 'dining_room' ? HOUSE.rooms.dining_room.turn : 0, c = Math.cos(turn), s = Math.sin(turn), dx = ux * c + uz * s, dz = -ux * s + uz * c, me = toHouse(player.room, player.at ?? { x: 0, z: 0 }), steep = F.ramps.some((r) => !r.flat && me.x > r.x0 && me.x < r.x1 && me.z > r.z0 && me.z < r.z1) && me.y > 0.05 && me.y < HOUSE.upper - 0.05 ? K.stairs : 1;
      F.walk(me, dx * dist * steep, dz * dist * steep); player.houseHeading = Math.atan2(dx, dz); if (me.y < 1 && me.z > 0.2) return 'street'; put(player, me); player.heading = rel(player.room, player.houseHeading); return null;
    },
    open(room, x, z) { const q = toHouse(room, { x, z, y: room === 'hall' ? player.at?.y ?? 0 : 0 }); return F.stand(q.x, q.z, q.y) != null; },
    /** For the comrade who keeps up with you: a way and open floor in a room's own frame, whichever floor of the hall; and his height in it. */
    pathIn(room, a, b) { const w = F.path(toHouse(room, a), toHouse(room, b)); return w && w.map((q) => { const r = fromHouse(q); return r.room === room ? r.at : null; }).filter(Boolean); },
    openAny(room, x, z) { const q = toHouse(room, { x, z }); return F.heights(q.x, q.z).length > 0; },
    settle(p) { if (p.room !== 'hall' || !p.at) return; const y = F.stand(p.at.x, p.at.z, p.at.y ?? 0); if (y != null) p.at.y = y; else { const all = F.heights(p.at.x, p.at.z); if (all.length) p.at.y = all.sort((a, b) => Math.abs(a - (player.at?.y ?? 0)) - Math.abs(b - (player.at?.y ?? 0)))[0]; } },
    atDoor: () => player.room === 'hall' && player.at && player.at.y < 1 && flat(player.at, inside) <= (C.rooms.exitReach ?? 2),
    /** Room-frame spots of everyone you could reach in your room; those on another floor of the hall are left out of it. */
    here() { const out = roomGeometry(player.room) ? seats(player.room, people) : new Map(); for (const p of people) if (p.room === player.room && p.at) { if (player.room === 'hall' && Math.abs((p.at.y ?? 0) - (player.at?.y ?? 0)) > K.seatY) out.set(p.id, { x: 1e3, z: 1e3 }); else out.set(p.id, { x: p.at.x, z: p.at.z }); } if (player.room === 'balcony') for (const p of people) if (p.room === 'balcony' && !p.at) out.set(p.id, { x: 0.35, z: 0 }); return out; },
  };
}

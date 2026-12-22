// What the renderer draws from a sim state: pure, so it is tested in node.
import { interiorOf, ROOMS } from './rooms.js';

/** Who is drawn: people in the player's room (or outdoors with them), not those gone through the gate. */
export function visiblePeople(s) {
  return s.people.filter((p) => !p.boarded && !p.escaped && (p.room ?? null) === (s.player.room ?? null)).map((p) => (p.id === s.player.carrying ? { ...p, x: s.player.x - Math.sin(s.player.heading) * 0.9, z: s.player.z - Math.cos(s.player.heading) * 0.9, heading: s.player.heading } : p));
}

/**
 * People standing on the same spot outdoors, drawn side by side: each one nearer than `gap` to someone before him in the list moves
 * out onto a ring round that spot. Only the drawing moves; the sim's spots stay. Pure.
 */
export const SPREAD = { gap: 0.62, ring: 0.85 };
export function spreadOut(people, C = SPREAD) {
  const out = [];
  for (const p of people) {
    let q = p; if (p.alive !== false && p.conscious !== false && !p.y) for (let k = 0; k < 6 && out.some((o) => Math.hypot(o.x - q.x, o.z - q.z) < C.gap); k++) { const a = (p.heading ?? 0) + Math.PI / 2 + k * 1.05; q = { ...p, x: p.x + Math.sin(a) * C.ring, z: p.z + Math.cos(a) * C.ring }; }
    out.push(q);
  } return out;
}

/**
 * The scene to draw: { interior, people, me } where interior is the interior key the player is in (or null outdoors),
 * people are placed for drawing, and me overrides the player's drawn spot when it differs from the sim's.
 * balcony: { x, z, y, heading } on the residence; people on it are drawn there from the street too.
 * rooms: the built rooms ({ seat(key, people) }, rooms.js buildRooms()), which put the people at their stations.
 */
export function sceneOf(s, balcony, rooms, C = ROOMS) {
  const room = s.player.room ?? null, interior = interiorOf(room, C);
  const gone = (p) => p.boarded || p.escaped;
  if (interior) {
    const simRooms = C.rooms[interior].rooms;
    return { interior, people: rooms.seat(interior, s.people.filter((p) => !gone(p) && simRooms.includes(p.room))), me: null };
  }
  const along = (u) => ({ x: balcony.x + Math.cos(balcony.heading) * u, z: balcony.z - Math.sin(balcony.heading) * u, y: balcony.y, heading: balcony.heading }); // side by side along the rail, whichever way it faces
  const onBalcony = s.people.filter((p) => !gone(p) && p.room === 'balcony').map((p, i) => ({ ...p, ...along((i - 0.5) * 0.9) }));
  const outside = visiblePeople({ ...s, player: { ...s.player, room: null } }).filter((p) => !p.room);
  const me = room === 'balcony' ? along(1.5) : null;
  return { interior: null, people: [...spreadOut(outside), ...onBalcony], me };
}

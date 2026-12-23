// What the renderer draws from a sim state: pure, so it is tested in node.
import { allRooms, interiorOf, ROOMS } from './rooms.js';
import { roomOpen } from '../town/room_walk.js';
import { wallMove } from '../../vendor/3d_engine/moves.js';

/** Who is drawn: people in the player's room (or outdoors with them), not those gone through the gate. */
export function visiblePeople(s) {
  return s.people.filter((p) => !p.boarded && !p.escaped && (p.room ?? null) === (s.player.room ?? null)).map((p) => (p.id === s.player.carrying ? { ...p, x: s.player.x - Math.sin(s.player.heading) * 0.9, z: s.player.z - Math.cos(s.player.heading) * 0.9, heading: s.player.heading } : p));
}

/**
 * People standing on the same spot outdoors, drawn side by side: each one nearer than `gap` to someone before him in the list moves
 * out onto a ring round that spot. Only the drawing moves; the sim's spots stay. Pure. For a single still picture: it has no
 * memory, so played frame by frame it jumps. The game uses personal_space.js.
 */
export const SPREAD = { gap: 0.62, ring: 0.85 };
export function spreadOut(people, C = SPREAD) {
  const out = [];
  for (const p of people) {
    let q = p; if (p.alive !== false && p.conscious !== false && !p.y) for (let k = 0; k < 6 && out.some((o) => Math.hypot(o.x - q.x, o.z - q.z) < C.gap); k++) { const a = (p.heading ?? 0) + Math.PI / 2 + k * 1.05; q = { ...p, x: p.x + Math.sin(a) * C.ring, z: p.z + Math.cos(a) * C.ring }; }
    out.push(q);
  } return out;
}

/** Where someone can be drawn standing, in world metres: open ground outside, open floor in the room you are in. -> (x, z) => bool. */
export function openAt(interior, simRoom, rooms, town) { return interior ? (x, z) => { const q = rooms.toRoom(interior, { x, z }); return roomOpen(simRoom, q.x, q.z); } : town.walkable; }

/** Someone going over a wall: the engine's climb at its foot, then off the top and down the far side (the wall hides the landing). Pure. */
export function climbing(p, K = p.climb) {
  const k = Math.min(1, Math.max(0, (K.t - K.seconds) / K.drop)), out = k * 1.1; // m past the wall's top as he drops
  return { anim: 'climb', action: wallMove(K.height)?.action, x: p.x + Math.sin(p.heading) * out, z: p.z + Math.cos(p.heading) * out, y: -K.height * k * k };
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
    const simRooms = allRooms(C)[interior].rooms;
    const here = s.people.filter((p) => !gone(p) && simRooms.includes(p.room)), up = rooms.frame?.(interior)?.y;
    return { interior, people: [...rooms.seat(interior, here.filter((p) => !p.at)), ...here.filter((p) => p.at).map((p) => ({ ...p, ...rooms.player(interior, p.at, p.heading), ...(up ? { y: up } : {}) }))], me: null }; // at: walking about in here
  }
  const along = (u) => ({ x: balcony.x + Math.cos(balcony.heading) * u, z: balcony.z - Math.sin(balcony.heading) * u, y: balcony.y, heading: balcony.heading }); // side by side along the rail, whichever way it faces
  const onBalcony = s.people.filter((p) => !gone(p) && p.room === 'balcony').map((p, i) => ({ ...p, ...along((i - 0.5) * 0.9) }));
  const outside = visiblePeople({ ...s, player: { ...s.player, room: null } }).filter((p) => !p.room).map((p) => (p.climb ? { ...p, ...climbing(p) } : p));
  const me = room === 'balcony' ? along(1.5) : null;
  return { interior: null, people: [...outside, ...onBalcony], me }; // people on one spot are eased apart by personal_space.js; a second rule here made them flicker
}

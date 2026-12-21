// What the renderer draws from a sim state: pure, so it is tested in node.
import { interiorOf, ROOMS } from './rooms.js';

/** Who is drawn: people in the player's room (or outdoors with them), not those gone through the gate. */
export function visiblePeople(s) {
  return s.people.filter((p) => !p.boarded && !p.escaped && (p.room ?? null) === (s.player.room ?? null)).map((p) => (p.id === s.player.carrying ? { ...p, x: s.player.x - Math.sin(s.player.heading) * 0.9, z: s.player.z - Math.cos(s.player.heading) * 0.9, heading: s.player.heading } : p));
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
  const onBalcony = s.people.filter((p) => !gone(p) && p.room === 'balcony').map((p, i) => ({ ...p, x: balcony.x + (i - 0.5) * 0.9, z: balcony.z, y: balcony.y, heading: balcony.heading }));
  const outside = visiblePeople({ ...s, player: { ...s.player, room: null } }).filter((p) => !p.room);
  const me = room === 'balcony' ? { x: balcony.x + 0.9, z: balcony.z, y: balcony.y, heading: balcony.heading } : null;
  return { interior: null, people: [...outside, ...onBalcony], me };
}

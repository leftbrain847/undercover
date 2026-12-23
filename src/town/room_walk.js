// Inside a room: where you can stand and where everyone stands, from 3D_engine's interior walk data (room.walk) and the
// stations rooms.js gives people. Pure of rendering: the sim calls it (the engine rooms are built once, on first use, and the
// renderer builds its own copies from the same seed, so both agree). Room frame: floor centred on the origin, door in +z.
import { townWalkable, townFindPath } from '../../vendor/3d_engine/index.js';
import { allRooms, interiorOf, makeRoom, stations, ROOMS } from '../render/rooms.js';

const built = new Map();
/** The engine room for a sim room key: { key, walk, spots, size } (or null for a room with no interior, e.g. the balcony). */
export function roomGeometry(simRoom, C = ROOMS) {
  const key = interiorOf(simRoom, C); if (!key) return null;
  if (!built.has(key)) { const { room } = makeRoom(key, C); built.set(key, { key, walk: room.walk, spots: room.spots, size: allRooms(C)[key].size, simRooms: allRooms(C)[key].rooms }); }
  return built.get(key);
}

/** Where the door puts you inside: { x, z } in the room frame. */
export const doorInside = (simRoom) => { const g = roomGeometry(simRoom); return g ? { ...g.walk.door.inside } : null; };

/** Can someone stand at (x, z) in the room (floor, not on a wall or furniture)? */
export const roomOpen = (simRoom, x, z) => { const g = roomGeometry(simRoom); return !!g && townWalkable(g.walk.grid, x, z); };

/** A way from a to b inside the room, round the walls and furniture (null: none). */
export const roomPath = (simRoom, a, b) => { const g = roomGeometry(simRoom); return g ? townFindPath(g.walk.grid, a, b) : null; };

/** Have you walked out through the door gap (past the wall line, in line with the gap)? */
export function pastDoor(simRoom, x, z) {
  const g = roomGeometry(simRoom); if (!g) return false;
  const D = g.walk.door;
  return z > D.gap.z + 0.15 && x >= D.gap.minX && x <= D.gap.maxX;
}

/** The people in a room at their stations: Map id -> { x, z } in the room frame. people: sim people (role, outfit, room, alive...). */
export function seats(simRoom, people, C = ROOMS) {
  const g = roomGeometry(simRoom, C); if (!g) return new Map();
  const here = people.filter((p) => !p.boarded && !p.escaped && g.simRooms.includes(p.room));
  const out = new Map(stations(g.key, here.filter((p) => !p.at), g.spots, g.walk, C).map((p) => [p.id, { x: p.x, z: p.z }]));
  for (const p of here) if (p.at) out.set(p.id, { x: p.at.x, z: p.at.z }); // at: walking about in here (the freed comrade), so he takes nobody's station; as view_state.js draws it
  return out;
}


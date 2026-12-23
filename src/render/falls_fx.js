// The meshes an accident moves (falls.js says where they are by the accident's age): the general's length of railing and his cigar.
import { railPiece, FALLS } from './falls.js';

/** piece: town3d info.balconyPiece; base: the building's ground height; cigar: the fx group's ember and smoke. */
export function createFallsFx({ piece, base = 0, cigar = [], surfaceY }) {
  const rest = piece ? { x: piece.position.x, y: piece.position.y, z: piece.position.z, h: piece.rotation.y } : null, cigarRest = cigar.map((o) => o.position.clone());
  const rail = (age) => {
    if (!rest) return; if (age == null) { piece.position.set(rest.x, rest.y, rest.z); piece.rotation.set(0, rest.h, 0); return; }
    const q = railPiece(age), o = { x: Math.sin(rest.h), z: Math.cos(rest.h) }, floor = surfaceY() - base + FALLS.balcony_rail.piece.rest;
    piece.position.set(rest.x + o.x * q.out + o.z * q.side, rest.y + (floor - rest.y) * q.drop, rest.z + o.z * q.out - o.x * q.side); piece.rotation.set(q.tilt, rest.h, 0);
  };
  return {
    /** at: where the cigar is now (null: back in his hand on the balcony); lit: he is out there smoking it. */
    update(falls, at, lit) {
      rail(falls.age('balcony_rail'));
      cigar.forEach((o, i) => { if (at) o.position.set(at.x, at.y + (cigarRest[i].y - cigarRest[0].y), at.z); else o.position.copy(cigarRest[i]); o.visible = !!at || lit; });
    },
  };
}

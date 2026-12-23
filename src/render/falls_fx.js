// The meshes an accident moves (falls.js says where they are by the accident's age): the general's length of railing and his cigar, the
// chandelier over the dining table and what rattles under it, and the cannon's smoke.
import * as THREE from 'three';
import { dressRoom } from '../../vendor/3d_engine/room_dressing.js';
import { DRESSING } from '../../vendor/3d_engine/room_dressing.js';
import { ROOMS } from './rooms.js';
import { railPiece, chandelierAt, FALLS } from './falls.js';

/** The chandelier over the head of the table: the engine's own (room_dressing.js), hung in an empty room so it can come down alone. */
export function hangChandelier(group, C = FALLS.chandelier, h = ROOMS.height) {
  const g = new THREE.Group(), room = { group: g, size: { w: 10, d: 7, h }, door: { x: 0, width: 1 }, windows: [] };
  dressRoom(room, { chandeliers: [{ x: 0, z: 0 }], skip: ['back', 'front', 'left', 'right'] });
  const hung = h - DRESSING.chandelier.drop; for (const o of g.children) o.geometry.translate(0, -hung, 0); // turned and dropped about its ring
  for (const o of g.children) { o.name = `${o.name}_fall`; o.castShadow = false; if (!o.name.includes('_lit')) { o.material.emissive.set(C.glow.color); o.material.emissiveIntensity = C.glow.power; } } // no baked light on it: a little of its own, or it hangs there black
  const meshes = [...g.children].map((o) => { const pivot = new THREE.Group(); pivot.name = 'fall_chandelier'; pivot.add(o); pivot.position.set(C.hang.x, hung, C.hang.z); group.add(pivot); return { pivot, mesh: o }; });
  return { hung, meshes };
}

/** piece: town3d info.balconyPiece; base: the building's ground height; cigar: the fx group's ember and smoke; rooms: interiors.groups; scene: for the smoke. */
export function createFallsFx({ piece, base = 0, cigar = [], surfaceY, rooms = {}, scene = null, C = FALLS }) {
  const rest = piece ? { x: piece.position.x, y: piece.position.y, z: piece.position.z, h: piece.rotation.y } : null, cigarRest = cigar.map((o) => o.position.clone());
  const rail = (age) => {
    if (!rest) return; if (age == null) { piece.position.set(rest.x, rest.y, rest.z); piece.rotation.set(0, rest.h, 0); return; }
    const q = railPiece(age), o = { x: Math.sin(rest.h), z: Math.cos(rest.h) }, floor = surfaceY() - base + C.balcony_rail.piece.rest;
    piece.position.set(rest.x + o.x * q.out + o.z * q.side, rest.y + (floor - rest.y) * q.drop, rest.z + o.z * q.out - o.x * q.side); piece.rotation.set(q.tilt, rest.h, 0);
  };
  let lamp = null, things = null;
  const table = (age, loose) => {
    const F = C.chandelier, group = rooms[F.room]; if (!group) return; lamp ??= hangChandelier(group, F);
    const q = age == null ? { y: lamp.hung, z: 0, tilt: loose ? F.loose : 0 } : chandelierAt(age, lamp.hung, F);
    for (const { pivot } of lamp.meshes) { pivot.position.set(F.hang.x, q.y, F.hang.z + q.z); pivot.rotation.set(q.tilt, 0, 0); }
    const R = F.rattle, t = age == null ? -1 : age - F.land, on = t >= 0 && t < R.seconds;
    if (on && !things?.length) { things = []; group.traverse((o) => { if (R.things.includes(o.name)) things.push({ o, y: o.position.y }); }); } // looked for on the hit: the furniture streams in
    for (const [i, k] of (things ?? []).entries()) k.o.position.y = k.y + (on ? R.hop * (1 - t / R.seconds) * Math.abs(Math.sin(t * R.rate + i * 1.7)) : 0);
  };
  const K = C.cannon.smoke, puffs = [];
  const smoke = (age, at) => {
    if (scene && at.length && !puffs.length) { const geo = new THREE.SphereGeometry(1, 8, 6); for (let i = 0; i < K.puffs * 4; i++) { const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: K.color, transparent: true, depthWrite: false })); m.name = 'fall_smoke'; scene.add(m); puffs.push(m); } }
    const t = age == null ? 0 : age - C.cannon.boom;
    puffs.forEach((m, i) => {
      const o = at[i % Math.max(1, at.length)], u = t / (K.life * (0.6 + 0.4 * ((i * 7) % 10) / 10)); m.visible = !!o && t > 0 && u < 1; if (!m.visible) return;
      const a = i * 2.4, r = K.spread * Math.min(1, t * 3) * (0.3 + ((i * 3) % 5) / 6); m.position.set(o.x + Math.cos(a) * r, o.y + K.rise * u + ((i % 3) - 1) * 0.2, o.z + Math.sin(a) * r);
      m.scale.setScalar(K.size * (0.35 + u)); m.material.opacity = 0.6 * (1 - u);
    });
  };
  return {
    /** at: where the cigar is now (null: back in his hand on the balcony); lit: he is out there smoking it; s: the sim's state; fumes: poseFalls' smoke. */
    update(falls, at, lit, s = null, fumes = []) {
      rail(falls.age('balcony_rail'));
      cigar.forEach((o, i) => { if (at) o.position.set(at.x, at.y + (cigarRest[i].y - cigarRest[0].y), at.z); else o.position.copy(cigarRest[i]); o.visible = !!at || lit; });
      table(falls.age('chandelier'), !!s?.sabotaged?.includes('chandelier'));
      smoke(falls.age('cannon'), fumes);
    },
  };
}

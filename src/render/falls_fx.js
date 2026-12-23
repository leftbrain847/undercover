// The meshes an accident moves (falls.js says where they are by the accident's age): the general's length of railing and his cigar, the
// chandelier over the dining table and what rattles under it, and the cannon's smoke.
import * as THREE from 'three';
import { dressRoom } from '../../vendor/3d_engine/room_dressing.js';
import { DRESSING } from '../../vendor/3d_engine/room_dressing.js';
import { ROOMS } from './rooms.js';
import { railPiece, chandelierAt, blastPlaces, FALLS } from './falls.js';
import { createAccidentFx } from './accident_fx.js';
import { shapePen } from '../../vendor/3d_engine/shape_pen.js';
import { heldThing } from '../../vendor/3d_engine/kits/street_1924/held.js';

/** The chandelier over the head of the table: the engine's own (room_dressing.js), hung in an empty room so it can come down alone. */
export function hangChandelier(group, C = FALLS.chandelier, h = ROOMS.height) {
  const g = new THREE.Group(), room = { group: g, size: { w: 10, d: 7, h }, door: { x: 0, width: 1 }, windows: [] };
  dressRoom(room, { chandeliers: [{ x: 0, z: 0 }], skip: ['back', 'front', 'left', 'right'] });
  const hung = h - DRESSING.chandelier.drop; for (const o of g.children) o.geometry.translate(0, -hung, 0); // turned and dropped about its ring
  for (const o of g.children) { o.name = `${o.name}_fall`; o.castShadow = false; if (o.name.includes('_lit')) { o.material.color.set(C.flame.color); o.material.emissive?.set(C.flame.color); o.material.emissiveIntensity = C.flame.power; } else { Object.assign(o.material, { metalness: C.brass.metal, roughness: C.brass.rough }); o.material.emissive.set(C.glow.color); o.material.emissiveIntensity = C.glow.power; } } // no baked light on it: a little of its own, or it hangs there black
  const meshes = [...g.children].map((o) => { const pivot = new THREE.Group(); pivot.name = 'fall_chandelier'; pivot.add(o); pivot.position.set(C.hang.x, hung, C.hang.z); group.add(pivot); return { pivot, mesh: o }; });
  return { hung, meshes };
}

/**
 * piece: town3d info.balconyPiece; base: the building's ground height; cigar: the fx group's ember and smoke; rooms: interiors.groups; scene: for
 * what flies; gun(): the cannon's group (courtyard.js); ground(x, z).
 */
export function createFallsFx({ piece, base = 0, cigar = [], surfaceY, rooms = {}, scene = null, gun = () => null, ground = () => 0, hands = () => false, head = () => null, C = FALLS }) {
  const rest = piece ? { x: piece.position.x, y: piece.position.y, z: piece.position.z, h: piece.rotation.y } : null, cigarRest = cigar.map((o) => o.position.clone());
  const fx = scene ? createAccidentFx(scene) : null, R = C.balcony_rail, K = C.cannon;
  const rail = (age) => {
    if (!rest) return; if (age == null) { piece.position.set(rest.x, rest.y, rest.z); piece.rotation.set(0, rest.h, 0); return; }
    const q = railPiece(age), o = { x: Math.sin(rest.h), z: Math.cos(rest.h) }, floor = surfaceY() - base + R.piece.rest;
    piece.position.set(rest.x + o.x * q.out + o.z * q.side, rest.y + (floor - rest.y) * q.drop, rest.z + o.z * q.out - o.x * q.side); piece.rotation.set(q.tilt, rest.h, 0);
  };
  const ends = []; // the two ends of the length of railing, and the middle of where he lands, in the world
  const splinters = (age, man) => {
    if (!fx || !piece) return;
    if (!ends.length && age != null) { piece.parent.updateWorldMatrix(true, false); for (const s of [-1, 1]) ends.push(piece.parent.localToWorld(new THREE.Vector3(rest.x + Math.cos(rest.h) * s * 1.25, rest.y + 1, rest.z - Math.sin(rest.h) * s * 1.25))); }
    const t = age == null ? null : age - R.crack;
    for (let e = 0; e < 2; e++) fx.puffs(`rail_dust_${e}`, R.dust, t, ends[e]);
    for (let i = 0; i < R.splinters.count; i++) { const at = ends[i % 2]; fx.thrown(`splinter_${i}`, 'splinter', R.splinters, t, at && { from: at, to: { x: at.x + Math.sin(rest.h) * (0.5 + (i % 3) * 0.5) + (i % 2 ? 0.5 : -0.5), y: ground(at.x, at.z) + 0.05, z: at.z + Math.cos(rest.h) * (0.5 + (i % 3) * 0.5) }, over: R.splinters.over + (i % 4) * 0.1, rise: 0.5 + (i % 3) * 0.3, spin: 1.5 + (i % 3) }); }
    fx.puffs('rail_land', R.dust, age == null ? null : age - R.land, man ? { x: man.x, y: ground(man.x, man.z) + 0.15, z: man.z } : null);
  };
  let lamp = null, things = null, spot = null;
  const table = (age, loose) => {
    const F = C.chandelier, group = rooms[F.room]; if (!group) return; lamp ??= hangChandelier(group, F);
    const q = age == null ? { y: lamp.hung, z: 0, tilt: loose ? F.loose : 0 } : chandelierAt(age, lamp.hung, F);
    for (const { pivot } of lamp.meshes) { pivot.position.set(F.hang.x, q.y, F.hang.z + q.z); pivot.rotation.set(q.tilt, 0, 0); }
    const S = F.rattle, t = age == null ? -1 : age - F.land, on = t >= 0 && t < S.seconds;
    if (on && !things?.length) { things = []; group.traverse((o) => { if (S.things.includes(o.name)) things.push({ o, y: o.position.y }); }); } // looked for on the hit: the furniture streams in
    for (const [i, k] of (things ?? []).entries()) k.o.position.y = k.y + (on ? S.hop * (1 - t / S.seconds) * Math.abs(Math.sin(t * S.rate + i * 1.7)) : 0);
    if (!fx) return; group.updateWorldMatrix(true, false); spot ??= { table: group.localToWorld(new THREE.Vector3(F.hang.x, F.rest.y, F.hang.z + F.rest.z)), rose: group.localToWorld(new THREE.Vector3(F.hang.x, ROOMS.height - 0.05, F.hang.z)) };
    fx.puffs('table_dust', F.dust, age == null ? null : age - F.land, spot.table); fx.puffs('rose', F.snap, age == null ? null : age - F.crack, spot.rose);
  };
  let goblet = null, held = null; const at2 = { l: new THREE.Vector3(), r: new THREE.Vector3() };
  /** The glass in his raised hand; it drops to the table when the thing lands. */
  const toast = (age) => {
    const F = C.chandelier, G = F.glass, t = age == null ? null : age - F.land;
    const up = scene && t != null && t < 0 && hands('general', at2), show = !!up || (t >= 0 && !!held);
    if (goblet) goblet.visible = show; if (!show) return;
    if (!goblet) { goblet = heldThing(THREE, shapePen(1), 'glass'); goblet.name = 'fall_glass'; goblet.scale.setScalar(G.size); scene.add(goblet); }
    if (up) { held ??= new THREE.Vector3(); held.copy(at2.r).y += G.up; }
    const u = up ? 0 : Math.min(1, t / G.drop); goblet.position.set(held.x + 0.12 * u, held.y + (G.table - held.y) * u * u, held.z + 0.08 * u); goblet.rotation.set(0, 0, -u * Math.PI / 2);
  };
  const hidden = new Set();
  /** Out of the lens: things in a drawn room that would stand between the shot and him. */
  const clear = (hide) => {
    for (const o of hidden) o.visible = true; hidden.clear(); const group = hide && rooms[hide.room]; if (!group) return;
    group.traverse((o) => { if (hide.things.includes(o.name) && o.visible) { o.visible = false; hidden.add(o); } });
  };
  let places = null;
  const cannon = (age, s, fumes) => {
    if (!fx) return; if (age == null) places = null; else places ??= blastPlaces(s, gun()?.position, ground, K);
    const P = places, t = age == null || !P ? null : age - K.boom;
    fx.puffs('fire', K.fire, t, P?.blast); fx.puffs('smoke', K.smoke, t, fumes[1]); fx.puffs('gun_smoke', K.gun, t, fumes[0]);
    const g = gun(); let fuse = null; if (g && P && age < K.boom) { g.updateWorldMatrix(true, false); fuse = g.localToWorld(new THREE.Vector3(0, K.breech.up, -K.breech.back)); }
    fx.puffs('fuse', K.fuse, fuse ? age : null, fuse);
    K.litter.forEach((l, i) => {
      const a = P?.from[l.who], b = P?.to[l.who], d = a && b ? Math.hypot(b.x - a.x, b.z - a.z) || 1 : 1, side = (i - 1) * 0.55;
      fx.thrown(`litter_${i}`, l.kind, l.look, t, a && b && { from: { x: a.x, y: ground(a.x, a.z) + (l.kind === 'boot' ? 0.4 : 1.8), z: a.z }, to: { x: b.x + ((b.x - a.x) / d) * K.fly.on - ((b.z - a.z) / d) * side, y: ground(b.x, b.z) + (l.kind === 'boot' ? 0.1 : 0.05), z: b.z + ((b.z - a.z) / d) * K.fly.on + ((b.x - a.x) / d) * side }, over: K.fly.over + i * 0.12, rise: K.fly.rise - i * 0.25, spin: K.fly.spin + i * 0.4 });
    });
  };
  /** A thread of smoke off the cap of whoever stood too near. */
  const wisp = (age, who) => {
    if (!fx) return; const t = age == null ? null : age - K.boom - K.wispFrom, on = t >= 0 && age < K.smoke.life && who?.length && head(who[0], top);
    fx.puffs('wisp', K.wisp, on ? t : null, on ? { x: top.x, y: top.y + K.wispUp, z: top.z } : null);
  };
  const top = new THREE.Vector3();
  return {
    /**
     * at: where the cigar is now (null: back in his hand on the balcony); lit: he is out there smoking it; s: the sim's state; man: where the
     * general lies after the rail; hide: { room, things } a shot wants out of the way.
     */
    update(falls, at, lit, s = null, man = null, hide = null, fumes = []) {
      const age = falls.age('balcony_rail');
      rail(age); splinters(age, man);
      cigar.forEach((o, i) => { if (at) o.position.set(at.x, at.y + (cigarRest[i].y - cigarRest[0].y), at.z); else o.position.copy(cigarRest[i]); o.visible = !!at || lit; });
      if (fx) { let e = null; if (cigar[0] && (at || lit)) { cigar[0].updateWorldMatrix(true, false); e = cigar[0].getWorldPosition(new THREE.Vector3()); } fx.puffs('ember', R.ember, e ? (age ?? 0) : null, e); }
      clear(hide); toast(falls.age('chandelier')); table(falls.age('chandelier'), !!s?.sabotaged?.includes('chandelier'));
      cannon(falls.age('cannon'), s, fumes); wisp(falls.age('cannon'), falls.marks?.get('cannon'));
    },
  };
}

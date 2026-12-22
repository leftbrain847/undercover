// The garrison's mark on the town (J's pick 24): posters by the street doors, long drapes on the fronts that matter, lantern
// strings over the plaza, the firing wall, ammunition boxes, and the salute cannon that can be stuffed. All of it is 3D_engine's
// kits/1924/regime_dressing.js; this file only says where. The solid pieces are town objects (data/town.json), so people walk round them.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { buildRegimeDressing } from '../../vendor/3d_engine/kits/1924/regime_dressing.js';

export const COURTYARD = {
  posters: { y: 1.75, out: 0.02, sides: [-1.25, 1.25, 2.05], tilt: 0.04, // m along the wall from a door; the lantern's side is left clear
    list: [['precinct', -1, 'eye'], ['cityhall', 1, 'sun'], ['bank', -1, 'fist'], ['clarion', 1, 'silence'], ['diner', -1, 'eye'], ['jazz', 1, 'silence'], ['backroom', 1, 'sun'], ['church', -1, 'fist'], ['market', 1, 'sun'], ['tena', -1, 'eye'], ['tenb', 1, 'fist'], ['board1', 1, 'silence'], ['board2', 1, 'eye'], ['elm1', 1, 'sun'], ['elm2', 1, 'fist'], ['warehouse', 1, 'eye']] },
  drapes: [['cityhall', -5.2], ['cityhall', 5.2], ['precinct', -4.4], ['precinct', 4.4], ['hill', -4.4], ['hill', 4.4]], drapeTop: 5.4, drapeOut: 0.06, // building, m along its front
  strings: [['pole_1', 'pole_2'], ['pole_3', 'pole_4'], ['pole_1', 'pole_4'], ['pole_2', 'pole_3']], stringY: 4.5, bulbs: 8, glow: { from: 0.25, dim: 0.35 }, // lit as the light goes
};

/** Where everything goes: a plan for buildRegimeDressing(). doors: town3d info.doors; objects: town objects with y. Pure. */
export function courtyardPlan(doors, objects, surfaceY, C = COURTYARD) {
  const door = new Map(doors.map((d) => [d.key, d])), obj = new Map(objects.map((o) => [o.id, o])), along = (d, u, y, out) => { const x = d.x + Math.cos(d.heading) * u + Math.sin(d.heading) * out, z = d.z - Math.sin(d.heading) * u + Math.cos(d.heading) * out; return { x, y: surfaceY(d.x + Math.sin(d.heading) * 0.6, d.z + Math.cos(d.heading) * 0.6) + y, z, heading: d.heading }; };
  const of = (kind) => objects.filter((o) => o.kind === kind).map((o) => ({ id: o.id, x: o.x, y: o.y ?? 0, z: o.z, heading: o.heading }));
  return {
    posters: C.posters.list.flatMap(([k, side, kind], i) => (door.has(k) ? [{ ...along(door.get(k), side * C.posters.sides[1], C.posters.y, C.posters.out), kind, tilt: ((i % 3) - 1) * C.posters.tilt }] : [])),
    drapes: C.drapes.flatMap(([k, u]) => (door.has(k) ? [along(door.get(k), u, C.drapeTop, C.drapeOut)] : [])),
    strings: C.strings.flatMap(([a, b]) => { const p = obj.get(a), q = obj.get(b); return p && q ? [{ a: { x: p.x, y: (p.y ?? 0) + C.stringY, z: p.z }, b: { x: q.x, y: (q.y ?? 0) + C.stringY, z: q.z }, n: C.bulbs }] : []; }),
    poles: of('string_pole'), ammo: of('ammo_stack'), walls: of('firing_wall'), bags: of('sandbag_wall'), cannons: of('salute_cannon'),
  };
}

export function buildCourtyard(doors, objects, surfaceY, C = COURTYARD) {
  const plan = courtyardPlan(doors, objects, surfaceY, C), d = buildRegimeDressing(THREE, mergeGeometries, plan), glow = d.group.getObjectByName('regime_lanterns')?.material, cannon = d.cannons.get('salute_cannon');
  let done = false;
  return { group: d.group, plan, cannon,
    /** night: 0 day .. 1 dark. s: the sim's state: the salute fires the cannon, and a stuffed one bursts. onBoom({ x, y, z }, burst) once. */
    update(dt, night, s, onBoom) {
      if (glow) glow.color.setScalar(C.glow.dim + (1 - C.glow.dim) * Math.min(1, Math.max(0, night - C.glow.from) * 3));
      const e = s.timeline?.events?.find((q) => q.id === 'cannon_salute'); if (cannon && e && !done && s.clockMin >= e.at) { done = true; const burst = (s.sprung ?? []).includes('cannon'); if (s.clockMin < e.at + 0.5) { burst ? cannon.blow() : cannon.fire(); onBoom?.(cannon.muzzle(), burst); } else if (burst) cannon.blow(); }
      if (e && s.clockMin < e.at) done = false; d.update(dt);
    } };
}

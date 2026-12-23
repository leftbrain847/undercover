// The garrison's mark on the town (J's pick 24): posters by the street doors, long drapes on the fronts that matter, lantern
// strings over the plaza, the firing wall, ammunition boxes, and the salute cannon that can be stuffed. All of it is 3D_engine's
// street_dressing.js in its 1924 look; this file only says where. The solid pieces are town objects (data/town.json), so people walk round them.
import * as THREE from 'three';
import { buildStreetDressing } from '../../vendor/3d_engine/street_dressing.js';
import { REGIME_DRESSING } from '../../vendor/3d_engine/kits/1924/regime_dressing.js';

export const COURTYARD = {
  posters: { y: 1.75, out: 0.02, beside: 0.5, tilt: 0.04, // m from the door's edge to a poster's middle; the lantern's side is left clear
    list: [['precinct', -1, 'eye'], ['cityhall', 1, 'sun'], ['bank', -1, 'fist'], ['clarion', 1, 'silence'], ['diner', -1, 'eye'], ['jazz', 1, 'silence'], ['backroom', 1, 'sun'], ['church', -1, 'fist'], ['market', 1, 'sun'], ['tena', -1, 'eye'], ['tenb', 1, 'fist'], ['board1', 1, 'silence'], ['board2', 1, 'eye'], ['elm1', 1, 'sun'], ['elm2', 1, 'fist'], ['warehouse', 1, 'eye']] },
  drapes: [['cityhall', -5.2], ['cityhall', 5.2], ['precinct', -4.4], ['precinct', 4.4], ['hill', -4.4], ['hill', 4.4]], drapeTop: 5.4, drapeOut: 0.06, // building, m along its front
  strings: [['pole_1', 'pole_2'], ['pole_3', 'pole_4'], ['pole_1', 'pole_4'], ['pole_2', 'pole_3']], stringY: 4.5, bulbs: 8, glow: { from: 0.25, dim: 0.35 }, // lit as the light goes
};

/** Where everything goes: a plan for buildStreetDressing(). doors: town3d info.doors; objects: town objects with y. Pure. */
export function courtyardPlan(doors, objects, surfaceY, C = COURTYARD) {
  const door = new Map(doors.map((d) => [d.key, d])), obj = new Map(objects.map((o) => [o.id, o])), along = (d, u, y, out) => { const x = d.x + Math.cos(d.heading) * u + Math.sin(d.heading) * out, z = d.z - Math.sin(d.heading) * u + Math.cos(d.heading) * out; return { x, y: surfaceY(d.x + Math.sin(d.heading) * 0.6, d.z + Math.cos(d.heading) * 0.6) + y, z, heading: d.heading }; };
  const of = (kind) => objects.filter((o) => o.kind === kind).map((o) => ({ id: o.id, x: o.x, y: o.y ?? 0, z: o.z, heading: o.heading }));
  return {
    posters: C.posters.list.flatMap(([k, side, kind], i) => (door.has(k) ? [{ ...along(door.get(k), side * ((door.get(k).width ?? 1.4) / 2 + C.posters.beside), C.posters.y, C.posters.out), key: k, kind, tilt: ((i % 3) - 1) * C.posters.tilt }] : [])),
    drapes: C.drapes.flatMap(([k, u]) => (door.has(k) ? [{ ...along(door.get(k), u, C.drapeTop, C.drapeOut), key: k }] : [])),
    strings: C.strings.flatMap(([a, b]) => { const p = obj.get(a), q = obj.get(b); return p && q ? [{ a: { x: p.x, y: (p.y ?? 0) + C.stringY, z: p.z }, b: { x: q.x, y: (q.y ?? 0) + C.stringY, z: q.z }, n: C.bulbs }] : []; }),
    poles: of('string_pole'), ammo: of('ammo_stack'), walls: of('firing_wall'), bags: of('sandbag_wall'), cannons: of('salute_cannon'),
  };
}

/** What hangs on a building, apart from the rest, so it can go when that building fades out of the camera's way: [{ key, object }]. */
function hangOnWalls(d, plan) {
  const out = [], sheet = d.group.getObjectByName('dressing_posters');
  if (sheet) { // one mesh of all the posters: draw each as its own slice of it (same buffers, same picture)
    sheet.removeFromParent(); const all = sheet.geometry, each = all.index.count / plan.posters.length;
    plan.posters.forEach((p, i) => { const g = new THREE.BufferGeometry(); g.setIndex(all.index); for (const k of Object.keys(all.attributes)) g.setAttribute(k, all.attributes[k]); g.setDrawRange(i * each, each); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(p.x, p.y, p.z), 0.8); const m = new THREE.Mesh(g, sheet.material); m.receiveShadow = true; d.group.add(m); out.push({ key: p.key, object: m }); });
  }
  for (const key of new Set(plan.drapes.map((q) => q.key))) { const o = buildStreetDressing({ drapes: plan.drapes.filter((q) => q.key === key) }, REGIME_DRESSING).group; d.group.add(o); out.push({ key, object: o }); }
  return out;
}

export function buildCourtyard(doors, objects, surfaceY, C = COURTYARD) {
  const plan = courtyardPlan(doors, objects, surfaceY, C), d = buildStreetDressing({ ...plan, drapes: [] }, REGIME_DRESSING), onWalls = hangOnWalls(d, plan), glow = d.group.getObjectByName('dressing_lanterns')?.material, cannon = d.cannons.get('salute_cannon');
  let done = false;
  return { group: d.group, plan, cannon,
    /** solid(key): is that building drawn solid just now? */
    onWalls(solid) { for (const q of onWalls) q.object.visible = solid(q.key); },
    /** night: 0 day .. 1 dark. s: the sim's state: the salute fires the cannon, and a stuffed one bursts. onBoom({ x, y, z }, burst) once. hold: not yet (the accident's own clock says when it goes off). */
    update(dt, night, s, onBoom, hold = false) {
      if (glow) glow.color.setScalar(C.glow.dim + (1 - C.glow.dim) * Math.min(1, Math.max(0, night - C.glow.from) * 3));
      const e = s.timeline?.events?.find((q) => q.id === 'cannon_salute'); if (cannon && e && !done && !hold && s.clockMin >= e.at) { done = true; const burst = (s.sprung ?? []).includes('cannon'); if (s.clockMin < e.at + 0.5) { burst ? cannon.blow() : cannon.fire(); onBoom?.(cannon.muzzle(), burst); } else if (burst) cannon.blow(); }
      if (e && s.clockMin < e.at) done = false; d.update(dt);
    } };
}

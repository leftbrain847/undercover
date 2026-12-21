// See-through buildings and room walls for a free camera (J, 2026-12-21): any building (walls and roof) or room wall
// between the camera and the hero fades, eased, so the camera can turn to any angle; the rest stay solid. Walls that
// can't fade (the town's perimeter and retaining walls) pull the camera in instead. Built on 3D_engine's wall_cam.js
// (#128): its capsule test (wallsCrossed), hold, fade targets, easing and pull-in. Pure: no three.js, no DOM.
import { WALLCAM, wallsCrossed, wallCutHold, wallCamTargets, easeWalls, pullInStep } from '../../vendor/3d_engine/wall_cam.js';

export const SEE_THROUGH = {
  ...WALLCAM,
  cut: { ...WALLCAM.cut, mode: 'fade', fadeOpacity: 0.18, radius: 0.35 }, // radius: the camera-to-head capsule (m)
  defaultH: 30, // m: a building with no known height is treated as this tall (covers towers and domes)
  headY: 1.5, // m: the point on the hero the camera must see
};

/** A building's four sides as fadeable walls, all with the building's id (one building fades as a whole). */
export function buildingWalls(buildings, C = SEE_THROUGH) {
  const out = [];
  for (const b of buildings) {
    const [x0, z0, x1, z1] = b.rect, h = b.h ?? C.defaultH;
    for (const [ax, az, bx, bz] of [[x0, z0, x1, z0], [x1, z0, x1, z1], [x1, z1, x0, z1], [x0, z1, x0, z0]]) out.push({ id: b.key, x0: ax, z0: az, x1: bx, z1: bz, h, base: 0 });
  }
  return out;
}

/** Walls that never fade (cuttable: false): segments { a: {x, z}, b: {x, z}, height }. */
export function fixedWalls(segs) {
  return segs.map((w, i) => ({ id: `fixed${i}`, x0: w.a.x, z0: w.a.z, x1: w.b.x, z1: w.b.z, h: w.height, base: 0, cuttable: false }));
}

/**
 * One frame: pull the wanted camera in at the fixed walls, then fade whatever lies between it and the hero's head.
 * st: the last frame's state or null; fade: fadeable walls (ids may repeat: one id is one building or wall); fixed: walls
 * that pull the camera in; cam: the wanted eye { x, y, z }; head: { x, y, z }. Returns { pos, values: { id: opacity }, st }.
 */
export function seeThroughStep(st, fade, fixed, cam, head, dt, C = SEE_THROUGH) {
  const pull = pullInStep(st?.pull, fixed, cam, head, dt, C);
  const crossed = new Set(wallsCrossed(fade, pull.pos, head, C));
  const held = wallCutHold(st?.hold, crossed, dt, C);
  const ids = st?.ids ?? [...new Set(fade.map((w) => w.id))].map((id) => ({ id }));
  const values = easeWalls(st?.values, wallCamTargets(ids, held.keys, C), dt, C);
  return { pos: pull.pos, values, st: { pull: pull.st, hold: held.hold, values, ids } };
}

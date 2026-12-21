// The opening: the player climbs over the mid-town retaining wall into the Plaza de Armas, with the engine's wall climb
// (3D_engine moves.js wallClimb: the clip keeps the root at the wall's foot, then the game moves it onto the top).
// Render-only: the sim's player already stands at the start; this just draws the way there, then hands over control.
import { wallClimb, MOVES } from '../../vendor/3d_engine/moves.js';

export const INTRO = {
  walkSeconds: 0.7, // from `from` m before the wall to its foot
  descendSeconds: 1.4, // off the far side and on to the start spot
  from: 1.6, // m: where the walk starts, from the wall's centre line
  dropFraction: 0.25, // the last part of the descent: the drop from the wall's top
  yaw: Math.PI,
  get seconds() { return this.walkSeconds + MOVES.climb.duration + this.descendSeconds; },
};

/**
 * The player's drawn pose t seconds into the intro: { x, z, y, heading, anim, action? }. wall: { a, b, height, thick, top? }
 * (top: the cap's height, else height). `action` is the engine climb clip to play during the climb phase.
 */
export function introAt(t, wall, start, C = INTRO) {
  const wz = wall.a.z, x = start.x, dir = Math.sign(start.z - wz) || 1, heading = dir > 0 ? 0 : Math.PI;
  const K = MOVES.climb, c = wallClimb(wall.top ?? wall.height);
  if (!c) throw new Error(`intro: the engine has no climb for a ${wall.top ?? wall.height} m wall`);
  const near = wz - dir * wall.thick / 2, far = wz + dir * wall.thick / 2, foot = near - dir * K.face, onTop = foot + dir * c.forward;
  if (t < C.walkSeconds) return { x, z: wz - dir * C.from + (foot - (wz - dir * C.from)) * (t / C.walkSeconds), y: 0, heading, anim: 'walk' };
  if (t < C.walkSeconds + c.duration) return { x, z: foot, y: 0, heading, anim: 'climb', action: c.action };
  if (t < C.seconds) {
    const k = (t - C.walkSeconds - c.duration) / C.descendSeconds, ke = Math.min(1, Math.abs(far - onTop) / (Math.abs(start.z - onTop) || 1));
    return { x, z: onTop + (start.z - onTop) * k, y: c.up * (1 - Math.min(1, Math.max(0, k - ke) / C.dropFraction)), heading, anim: 'walk' };
  }
  return { x: start.x, z: start.z, y: 0, heading, anim: 'idle' };
}

// The opening: the player climbs over the perimeter wall at the entry point (state.entry), with the engine's wall climb
// (3D_engine moves.js wallClimb: the clip keeps the root at the wall's foot, the body rises and passes over, then the game
// moves the root onto the top by the climb's own { forward, up }, so the drawn body doesn't jump). The climb spot is the low
// stretch town3d builds in the wall at the entry (TOWN3D.perimeter.breach): the engine's climbs are baked for 1.4 to 2.6 m.
// Render-only: the sim's player already stands at the entry; this just draws the way there, then hands over control.
// Works for a wall in any direction: everything is measured along the wall's normal (s, metres from its centre line,
// positive toward the start) and along the wall (the start's own spot).
import { wallClimb, MOVES } from '../../vendor/3d_engine/moves.js';

export const INTRO = {
  walkSeconds: 0.7, // from `from` m before the wall to its foot
  crossSeconds: 0.4, // along the wall's top to the far edge
  dropSeconds: 0.6, // off the far edge to the ground (2.2 m in 0.6 s is 3.7 m/s: slower than a sprint, 5.5 m/s)
  settleSeconds: 0.8, // from where he lands to the start spot
  from: 1.6, // m: where the walk starts, from the wall's centre line
  yaw: Math.PI, // the camera's yaw once control starts (the opening eases to it from behind the climb; see introCamYaw)
  get seconds() { return this.walkSeconds + MOVES.climb.duration + this.crossSeconds + this.dropSeconds + this.settleSeconds; },
};

/** Unit normal of the wall a to b, pointing to the side the start is on. */
function normalToward(wall, start) {
  let nx = -(wall.b.z - wall.a.z), nz = wall.b.x - wall.a.x; const m = Math.hypot(nx, nz) || 1; nx /= m; nz /= m;
  const d = (start.x - wall.a.x) * nx + (start.z - wall.a.z) * nz;
  return d < 0 ? { x: -nx, z: -nz, d: -d } : { x: nx, z: nz, d };
}

/** The way the player faces while crossing the wall (toward the start side). */
export function introHeading(wall, start) { const n = normalToward(wall, start); return Math.atan2(n.x, n.z); }
/** The camera yaw that sits behind him while he crosses the wall (heading + PI). */
export function introYaw(wall, start) { return introHeading(wall, start) + Math.PI; }

/**
 * The camera yaw t seconds in: behind him for the climb (so the wall is seen from outside), then easing round to the
 * normal start view (C.yaw) while he crosses, drops and settles, so there is no snap when control starts. Pure.
 */
export function introCamYaw(t, wall, start, C = INTRO) {
  const from = introYaw(wall, start), c = wallClimb(wall.top ?? wall.height), t0 = C.walkSeconds + (c?.duration ?? MOVES.climb.duration);
  const k = Math.min(1, Math.max(0, (t - t0) / (C.seconds - t0))), e = k * k * (3 - 2 * k);
  const gap = Math.atan2(Math.sin(C.yaw - from), Math.cos(C.yaw - from));
  return from + gap * e;
}

/**
 * The player's drawn pose t seconds into the intro: { x, z, y, heading, anim, action? }. wall: { a, b, height, thick, top? }
 * (top: the cap's height, else height). `action` is the engine climb clip to play during the climb phase.
 */
export function introAt(t, wall, start, C = INTRO) {
  const K = MOVES.climb, c = wallClimb(wall.top ?? wall.height);
  if (!c) throw new Error(`intro: the engine has no climb for a ${wall.top ?? wall.height} m wall`);
  const n = normalToward(wall, start), heading = Math.atan2(n.x, n.z), half = wall.thick / 2;
  const at = (s, y = 0) => ({ x: start.x + n.x * (s - n.d), z: start.z + n.z * (s - n.d), y, heading });
  const foot = -(half + K.face), onTop = foot + c.forward, landing = half + 0.2;
  const t1 = C.walkSeconds, t2 = t1 + c.duration, t3 = t2 + C.crossSeconds, t4 = t3 + C.dropSeconds;
  if (t < t1) return { ...at(-C.from + (foot + C.from) * (t / t1)), anim: 'walk' };
  if (t < t2) return { ...at(foot), anim: 'climb', action: c.action };
  if (t < t3) return { ...at(onTop + (half - onTop) * ((t - t2) / C.crossSeconds), c.up), anim: 'walk' };
  if (t < t4) { const k = (t - t3) / C.dropSeconds; return { ...at(half + (landing - half) * k, c.up * (1 - k)), anim: 'walk' }; }
  if (t < C.seconds) return { ...at(landing + (n.d - landing) * ((t - t4) / C.settleSeconds)), anim: 'walk' };
  return { ...at(n.d), anim: 'idle' };
}

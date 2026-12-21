// The opening: the player climbs over the mid-town retaining wall into the Plaza de Armas. Render-only: the sim's
// player already stands at the start; this just draws the way there, then hands over control.
export const INTRO = { seconds: 3.2, climbAt: 0.9, overAt: 2.2, from: 2.2, yaw: Math.PI };

/** The player's drawn pose t seconds into the intro: { x, z, y, heading, anim }. wall: { a, b, height, thick }. */
export function introAt(t, wall, start, C = INTRO) {
  const wz = wall.a.z, x = start.x, heading = Math.sign(start.z - wz) >= 0 ? 0 : Math.PI;
  const dir = Math.sign(start.z - wz) || 1;
  if (t < C.climbAt) return { x, z: wz - dir * C.from + dir * (C.from - wall.thick) * (t / C.climbAt), y: 0, heading, anim: 'walk' };
  if (t < C.overAt) { const k = (t - C.climbAt) / (C.overAt - C.climbAt); return { x, z: wz - dir * wall.thick + dir * wall.thick * 2 * k, y: Math.sin(Math.PI * k) * (wall.height + 0.1), heading, anim: 'climb' }; }
  if (t < C.seconds) { const k = (t - C.overAt) / (C.seconds - C.overAt); return { x, z: wz + dir * wall.thick + (start.z - wz - dir * wall.thick) * k, y: 0, heading, anim: 'walk' }; }
  return { x: start.x, z: start.z, y: 0, heading, anim: 'idle' };
}

// The opening (J, 2026-12-21: the engine's wall climb clipped through the low stretch and dropped the hero on a narrow strip,
// so the opening has no climb): the hero stands inside the wall at the entry spot (state.entry), on walkable ground, facing
// into town, and the screen fades in. Control starts at once; only the fade takes time. The climb move itself stays for
// gameplay elsewhere. Render-only: the sim's player already stands at the entry.
// See docs/decisions/opening_no_climb.md.

export const INTRO = {
  seconds: 0.8, // the fade-in
};

/** Unit normal of the wall a to b, pointing to the side the start is on. */
function normalToward(wall, start) {
  let nx = -(wall.b.z - wall.a.z), nz = wall.b.x - wall.a.x; const m = Math.hypot(nx, nz) || 1; nx /= m; nz /= m;
  const d = (start.x - wall.a.x) * nx + (start.z - wall.a.z) * nz;
  return d < 0 ? { x: -nx, z: -nz, d: -d } : { x: nx, z: nz, d };
}

/** The way the hero faces at the start: away from the wall, into town. */
export function introHeading(wall, start) { if (Number.isFinite(start.heading)) return start.heading; const n = normalToward(wall, start); return Math.atan2(n.x, n.z); } // the sim's start heading (into town); a start without one faces away from the wall
/** The camera yaw that sits behind him at the start (heading + PI). */
export function introYaw(wall, start) { return introHeading(wall, start) + Math.PI; }
/** The camera yaw t seconds in: behind the hero, looking the way he faces, from the first frame. */
export function introCamYaw(t, wall, start) { return introYaw(wall, start); }

/** The hero's drawn pose: standing at the start spot, facing into town. */
export function introAt(t, wall, start) { return { x: start.x, z: start.z, y: 0, heading: introHeading(wall, start), anim: 'idle' }; }

/** How black the screen is t seconds in: 1 at the start, 0 when the fade is done (smooth). */
export function introFade(t, C = INTRO) { const k = Math.min(1, Math.max(0, t / C.seconds)); return 1 - k * k * (3 - 2 * k); }

/**
 * How far to turn the opening's camera (and him with it) so no building stands between them, or beside the lens: the smallest turn that is clear, 0 when none is needed
 * or none helps. rects: the buildings, [x0, z0, x1, z1]; dist: how far back the camera is; gap: how much clear air it wants round it. Pure.
 */
export function clearTurn(yaw, at, rects, { dist = 7.5, gap = 0.9, step = Math.PI / 24, most = Math.PI * 0.75 } = {}) {
  const hit = (a) => rects.some(([x0, z0, x1, z1]) => { for (let d = 0.6; d <= dist; d += 0.3) { const x = at.x + Math.sin(a) * d, z = at.z + Math.cos(a) * d; if (x > x0 - gap && x < x1 + gap && z > z0 - gap && z < z1 + gap) return true; } return false; });
  for (let t = 0; t <= most; t += step) for (const s of t ? [1, -1] : [1]) if (!hit(yaw + s * t)) return s * t; return 0;
}

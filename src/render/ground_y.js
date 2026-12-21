// People, bodies and dropped items stand on the ground's real height (3D_engine townSurfaceY: roads 0, sidewalks, open lots and
// building floors one curb up), not at y = 0, so nobody sinks into raised ground. Stepping up or down a curb is eased a little:
// down over `easeS`, up with a lag of at most `maxLagM` (feet are never more than that below the surface). Pure but for its own map.
export const GROUND = {
  easeS: 0.06, // s: the time constant of a step down or up (a curb is 0.15 m, so it is over in about a quarter second)
  maxLagM: 0.04, // m: stepping up, the feet are never lower than this under the surface
};

/** A per-thing ground follower: step(id, surface, dt) -> the y to draw at. The first sight of an id starts on the surface. */
export function createGroundFollower(C = GROUND) {
  const ys = new Map();
  return {
    step(id, surface, dt) {
      let y = ys.get(id);
      if (y === undefined) y = surface;
      else {
        y += (surface - y) * Math.min(1, dt / C.easeS);
        if (y < surface - C.maxLagM) y = surface - C.maxLagM;
      }
      ys.set(id, y); return y;
    },
    forget(id) { ys.delete(id); },
    get size() { return ys.size; },
  };
}

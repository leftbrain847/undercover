// Townsfolk on the sidewalks, in the engine's casual clothes (3D_engine casual_outfit.js: t-shirt, jeans, sneakers): render-only
// ambience, no gameplay. They are not sim people: nobody notices, talks to or hits them, and the walk grid, the sim and the score
// never see them. Each walks back and forth along a stretch of sidewalk beside a street (the engine's roadAxes), paused for a
// moment at each end, and stops short of the hero so he is never walked through. Deterministic: a pure function of time.
import { roadAxes } from '../../vendor/3d_engine/auto_cam.js';

export const TOWNSFOLK = {
  count: 9, speed: 1.15, pauseS: 2.5, avoidHeroM: 1.8, // walkers, m/s, wait at each end, stop this far from the hero
  minLenM: 14, maxLenM: 34, margin: 3, // a stretch of sidewalk is this long (m), and keeps this clear of the crossing at its ends
  looks: { // outfit key -> casualOutfit colours; the stand-in far away wears the 'civilian' look
    casual_0: { shirt: '#3d6fb6', jeans: '#2b3d5c', shoes: '#e8e4da' },
    casual_1: { shirt: '#b9553f', jeans: '#3a3a42', shoes: '#2a2622' },
    casual_2: { shirt: '#e0d8c4', jeans: '#4a5a78', shoes: '#c9c2b0' },
    casual_3: { shirt: '#5f8a4f', jeans: '#5a4a3a', shoes: '#e8e4da' },
    casual_4: { shirt: '#c9a23a', jeans: '#2f2f38', shoes: '#2a2622' },
    casual_5: { shirt: '#8a4a7a', jeans: '#3d4a60', shoes: '#d9d4c6' },
  },
  // what they really wear (J, 2026-12-22: era clothes): the Boomtown 1924 cast, one person per walker (3D_engine kits/street_1924/people);
  // the casual looks above are only the fallback if those bodies fail to load
  cast: ['broker', 'hattie', 'jake', 'clara', 'walter', 'daisy', 'otis', 'henry', 'jake'],
};

const hash = (n) => { let h = 2166136261 ^ n; h = Math.imul(h ^ (h >>> 15), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };

/** The walkers' lanes: [{ id, ax, az, bx, bz, len, look, phase }] in the GAME frame (metres), on the sidewalk beside a street. Pure. */
export function townsfolkLanes(town, C = TOWNSFOLK) {
  const axes = roadAxes(town.plan), cell = town.plan.grid.cell, looks = Object.keys(C.looks), lanes = [];
  const segs = axes.segs.filter((s) => s.len >= C.minLenM + 2 * C.margin);
  for (let n = 0; lanes.length < C.count && segs.length && n < C.count * 12; n++) {
    const s = segs[Math.floor(hash(n * 7 + 1) * segs.length)], side = hash(n * 7 + 2) < 0.5 ? -1 : 1, off = s.width / 2 + cell / 2;
    const room = s.len - 2 * C.margin, len = Math.min(C.maxLenM, Math.max(C.minLenM, room * (0.5 + 0.5 * hash(n * 7 + 3)))), start = C.margin + (room - len) * hash(n * 7 + 4);
    const nx = -s.uz * side, nz = s.ux * side, at = (t) => ({ x: s.x0 + s.ux * t + nx * off - town.off, z: s.z0 + s.uz * t + nz * off - town.off });
    const a = at(start), b = at(start + len);
    const steps = Math.ceil(len / 0.5), ok = Array.from({ length: steps + 1 }, (_, i) => i / steps).every((k) => town.walkable(a.x + (b.x - a.x) * k, a.z + (b.z - a.z) * k)); // every half metre is open: no crate, post or fountain in the way
    if (!ok) continue;
    lanes.push({ person: C.cast?.[lanes.length % C.cast.length] ?? null, id: `townsfolk_${lanes.length + 1}`, ax: a.x, az: a.z, bx: b.x, bz: b.z, len, look: looks[lanes.length % looks.length], phase: hash(n * 7 + 5) });
  }
  return lanes;
}

/** Where a walker is t seconds in: { x, z, heading, walking }: there and back along its lane, pausing at each end. Pure. */
export function walkerAt(lane, t, C = TOWNSFOLK) {
  const leg = lane.len / C.speed, cycle = 2 * (leg + C.pauseS), u = (((t / 1 + lane.phase * cycle) % cycle) + cycle) % cycle;
  let k, dir, walking = true;
  if (u < leg) { k = u / leg; dir = 1; } else if (u < leg + C.pauseS) { k = 1; dir = 1; walking = false; } else if (u < 2 * leg + C.pauseS) { k = 1 - (u - leg - C.pauseS) / leg; dir = -1; } else { k = 0; dir = -1; walking = false; }
  const x = lane.ax + (lane.bx - lane.ax) * k, z = lane.az + (lane.bz - lane.az) * k, h = Math.atan2((lane.bx - lane.ax) * dir, (lane.bz - lane.az) * dir);
  return { x, z, heading: h, walking };
}

/** The townsfolk as people the crowd draws: { id, outfit, x, z, heading, anim, alive, conscious }. hero: { x, z } (they wait for him). */
export function createTownsfolk(town, C = TOWNSFOLK) {
  const lanes = townsfolkLanes(town, C), held = new Map(); // id -> seconds held back so far (the walker's own clock stops while he waits)
  return {
    lanes,
    people(t, hero = null) {
      return lanes.map((l) => {
        const clock = t - (held.get(l.id) ?? 0), w = walkerAt(l, clock, C);
        if (hero && w.walking && Math.hypot(hero.x - w.x, hero.z - w.z) < C.avoidHeroM) { held.set(l.id, (held.get(l.id) ?? 0) + (t - (l.last ?? t))); l.last = t; return { id: l.id, person: l.person, outfit: l.look, x: w.x, z: w.z, heading: w.heading, anim: 'idle', alive: true, conscious: true, suspicion: 0 }; }
        l.last = t; return { id: l.id, person: l.person, outfit: l.look, x: w.x, z: w.z, heading: w.heading, anim: w.walking ? 'walk' : 'idle', alive: true, conscious: true, suspicion: 0 };
      });
    },
  };
}

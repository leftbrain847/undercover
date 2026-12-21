// Small reuse drop-ins on the town, from 3D_engine pieces: chimney smoke on a few roofs (motes.js smoke) and dust in the
// jail (motes.js dust). Lantern, fountain, ropes and the garden path join here in their own PRs. No new gameplay: all of
// it is scenery, and everything tunable is in TOWN_FX. Positions are in the game's metres (the town group's frame).
import * as THREE from 'three';
import { motesEmitter } from '../../vendor/3d_engine/motes.js';
import { createBuilder } from './geo.js';

export const TOWN_FX = {
  chimneys: { // a brick stack on the roof and smoke rising from it; `at` is the fraction across the building's footprint (x, z)
    stack: { w: 0.7, h: 1.3, color: '#8a5a44', sink: 0.4 }, // m; sink: how far the stack goes down into the roof (the roof is lower than the building's height at its edges)
    smoke: { lift: 0.1, seeds: 20 }, // m above the stack top; first seed
    list: [
      { building: 'diner', at: [0.25, 0.3] },
      { building: 'tena', at: [0.7, 0.5] },
      { building: 'elm1', at: [0.3, 0.5] },
      { building: 'hill', at: [0.2, 0.7] },
      { building: 'board1', at: [0.75, 0.3] },
      { building: 'clarion', at: [0.5, 0.65] },
    ],
  },
  jailDust: { room: 'jail', volume: { w: 6, h: 2.6, d: 5 }, y: 0.3, seed: 31 }, // the cell block's air in the lamp light
};

/** Chimney placements for the buildings the town has: [{ building, x, z, y }] in game metres (y: the stack's top). Pure. */
export function chimneySpots(buildings, C = TOWN_FX.chimneys) {
  const out = [];
  for (const c of C.list) {
    const b = buildings.find((q) => q.key === c.building); if (!b) continue;
    const [x0, z0, x1, z1] = b.rect;
    out.push({ building: c.building, x: x0 + (x1 - x0) * c.at[0], z: z0 + (z1 - z0) * c.at[1], y: b.h - C.stack.sink + C.stack.h });
  }
  return out;
}

/** Brick stacks and their smoke, one group: { group }. buildings: town3d.info.buildings. */
export function buildChimneys(buildings, C = TOWN_FX.chimneys) {
  const group = new THREE.Group(); group.name = 'chimneys'; const B = createBuilder();
  chimneySpots(buildings, C).forEach((s, i) => {
    B.block(s.x, s.y - C.stack.h, s.z, C.stack.w, C.stack.h, C.stack.w, C.stack.color);
    const sm = motesEmitter('smoke', { seed: C.smoke.seeds + i }); sm.position.set(s.x, s.y + C.smoke.lift, s.z); group.add(sm);
  });
  group.add(B.mesh(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 })));
  return { group };
}

/** Dust in the air of the jail: an emitter in the room's group (room frame: floor at y = 0, centred). */
export function jailDust(C = TOWN_FX.jailDust) {
  const d = motesEmitter('dust', { seed: C.seed, volume: C.volume }); d.position.set(0, C.y, 0); d.name = 'jail_dust';
  return d;
}

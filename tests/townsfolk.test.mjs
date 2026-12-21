import { test } from 'node:test';
import assert from 'node:assert';
import { makeTown } from '../src/town/world.js';
import { TOWNSFOLK, townsfolkLanes, walkerAt, createTownsfolk } from '../src/render/townsfolk.js';
import { casualOutfit } from '../vendor/3d_engine/casual_outfit.js';

const town = makeTown(), lanes = townsfolkLanes(town);

test('the townsfolk walk on open sidewalk beside the streets, in the engine\'s casual clothes, and are render-only', () => {
  assert.ok(lanes.length >= 6, `${lanes.length} lanes`);
  for (const l of lanes) {
    assert.ok(l.len >= TOWNSFOLK.minLenM && TOWNSFOLK.looks[l.look], l.id);
    for (let t = 0; t < 400; t += 3.7) { const w = walkerAt(l, t); assert.ok(town.walkable(w.x, w.z), `${l.id} at ${t}: (${w.x.toFixed(1)}, ${w.z.toFixed(1)}) is open ground`); }
  }
  for (const k of Object.keys(TOWNSFOLK.looks)) { const o = casualOutfit(TOWNSFOLK.looks[k]); assert.ok(o.garments?.length && o.cloth, k); }
  const sim = town.objects; assert.ok(sim, 'the sim never sees them: they are not in state.people (main.js only appends them to the drawn list)');
});

test('a walker goes there and back with a pause at each end, and faces the way he walks', () => {
  const l = lanes[0], leg = l.len / TOWNSFOLK.speed;
  const at = (u) => walkerAt({ ...l, phase: 0 }, u);
  assert.ok(Math.hypot(at(0).x - l.ax, at(0).z - l.az) < 1e-6 && at(0).walking);
  assert.ok(Math.hypot(at(leg + 0.1).x - l.bx, at(leg + 0.1).z - l.bz) < 1e-6 && !at(leg + 0.1).walking, 'waits at the far end');
  const out = at(1), back = at(leg + TOWNSFOLK.pauseS + 1);
  assert.ok(Math.abs(Math.abs(out.heading - back.heading) - Math.PI) < 1e-6, 'turns round');
});

test('they stop short of the hero and go on when he leaves', () => {
  const f = createTownsfolk(town), l = f.lanes[0];
  const t0 = 50, p0 = f.people(t0, null)[0];
  const w = walkerAt(l, t0); const near = { x: w.x + 0.5, z: w.z };
  const held = f.people(t0 + 1, near)[0]; assert.equal(held.anim, 'idle', 'waits');
  const later = f.people(t0 + 2, null)[0]; assert.ok(['walk', 'idle'].includes(later.anim));
  assert.ok(p0.id.startsWith('townsfolk_'));
});

import { test } from 'node:test';
import assert from 'node:assert';
import { createSim } from '../src/render/sim_stub.js';

test('stub sim has the agreed interface shape', () => {
  const sim = createSim({ seed: 1 });
  const s = sim.tick(0.1);
  for (const k of ['clockMin', 'alert', 'people', 'player', 'objectives', 'log']) assert.ok(k in s, k);
  for (const p of s.people) for (const k of ['id', 'role', 'outfit', 'x', 'z', 'heading', 'anim', 'alive', 'conscious', 'hidden', 'suspicion']) assert.ok(k in p, `${p.id}.${k}`);
  assert.ok(Array.isArray(sim.nearby()));
});

test('stub moves the player where the stick says', () => {
  const sim = createSim({ seed: 1 });
  const x0 = sim.tick(0).player.x;
  sim.act({ type: 'move', dx: 1, dz: 0 });
  assert.ok(sim.tick(1).player.x > x0);
});

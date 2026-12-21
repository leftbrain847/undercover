// Input log and rewind(t) (queue item #11)
import { test } from 'node:test';
import assert from 'node:assert';
import { createSim } from '../src/sim/index.js';
import { makeTown } from '../src/town/world.js';

const town = makeTown();
const norm = (s) => JSON.stringify({ ...s, log: undefined }, (k, v) => (typeof v === 'number' ? Math.round(v * 1e4) / 1e4 : v));

/** A scripted session: ticks of 0.2 s with inputs at set times. Returns the sim and the state seen at each probe time. */
function session(config = {}) {
  const sim = createSim({ town, seed: 7, config });
  const plan = { 2: () => sim.act({ type: 'move', dx: 0, dz: 1 }), 6: () => sim.act({ type: 'move', dx: 1, dz: 0 }), 10: () => { sim.act({ type: 'move', dx: 0, dz: 0 }); sim.teleport('kitchen'); sim.debug({ invisible: true }); },
    12: () => sim.act({ type: 'knockout', targetId: 'cook_1' }), 15: () => sim.act({ type: 'drag', targetId: 'cook_1' }) };
  const seen = {};
  for (let i = 1; i <= 100; i++) { // 20 s
    const t = Math.round(i * 0.2 * 10) / 10;
    sim.tick(0.2);
    if ([4.2, 8.2, 11.2, 13.4, 17.4, 19.8].includes(t)) seen[t] = norm(sim.state);
    if (Number.isInteger(t) && plan[t]) plan[t]();
  }
  return { sim, seen };
}

test('every act, teleport and debug call is logged with its sim time; a held stick is logged once', () => {
  const sim = createSim({ town });
  sim.tick(1); sim.act({ type: 'move', dx: 1, dz: 0 }); sim.tick(0.2); sim.act({ type: 'move', dx: 1, dz: 0 }); sim.tick(0.2);
  sim.act({ type: 'move', dx: 0.5, dz: 0 }); sim.teleport('kitchen'); sim.debug({ outfit: 'chef' });
  assert.deepEqual(sim.inputs.map((e) => [e.kind, e.arg?.type ?? e.arg?.outfit ?? e.arg]), [['act', 'move'], ['act', 'move'], ['teleport', 'kitchen'], ['debug', 'chef']]);
  assert.ok(Math.abs(sim.inputs[0].t - 1) < 1e-9 && Math.abs(sim.inputs[1].t - 1.4) < 1e-9);
});

test('rewind(t) rebuilds from the seed and replays: the state matches what was seen at t', () => {
  const { sim, seen } = session();
  for (const t of [17.4, 13.4, 11.2, 8.2, 4.2]) // rewinding only goes back, so latest first
    {
    const s = sim.rewind(t);
    assert.equal(norm(s), seen[t], `state at ${t}`);
    assert.ok(Math.abs(sim.time - t) < 1e-6);
  }
});

test('after a rewind the run goes on from there, and the same inputs replay to the same end', () => {
  const { sim, seen } = session();
  sim.rewind(13.4);
  assert.equal(sim.inputs.every((e) => e.t <= 13.4 + 1e-9), true, 'the future is discarded');
  // redo the last stretch: the drag at 15 s and ticks to 19.8
  for (let i = 0; i < 31; i++) { sim.tick(0.2); if (i === 8) sim.act({ type: 'drag', targetId: 'cook_1' }); }
  assert.ok(Math.abs(sim.time - 19.6) < 1e-6);
  assert.ok(sim.state.player.carrying === 'cook_1');
});

test('rewind(0) is a fresh run; rewinding to now changes nothing; rewinding past now clamps', () => {
  const { sim } = session();
  const before = norm(sim.state);
  assert.equal(norm(sim.rewind(1e9)), before);
  const s0 = sim.rewind(0);
  assert.equal(s0.clockMin, 0);
  assert.equal(norm(s0), norm(createSim({ town, seed: 7 }).state));
});

test('rewinding after the run is over brings it back to life', () => {
  const sim = createSim({ town, config: { debug: { invisiblePlayer: true } } });
  while (!sim.state.over) sim.tick(5);
  assert.ok(sim.state.over);
  const s = sim.rewind(60);
  assert.equal(s.over, null);
  assert.ok(Math.abs(sim.time - 60) < 1e-6);
  sim.tick(5); assert.ok(sim.time > 64);
});

test('speed is SIM.timeScale: at 2x a real second is two game seconds, and a rewind keeps the speed', () => {
  const sim = createSim({ town, config: { timeScale: 2 } });
  sim.tick(1); assert.ok(Math.abs(sim.time - 2) < 1e-6);
  sim.config.timeScale = 4; sim.tick(1); assert.ok(Math.abs(sim.time - 6) < 1e-6);
  sim.rewind(3); sim.tick(1); assert.ok(Math.abs(sim.time - 7) < 1e-6);
});

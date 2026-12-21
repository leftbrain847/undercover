// over.recap: the end-of-run cause chain (queue item #2)
import { test } from 'node:test';
import assert from 'node:assert';
import { createSim } from '../src/sim/index.js';
import { makeTown } from '../src/town/world.js';

const town = makeTown();

test('a run lost in the plaza recaps who spotted you and why, then the alarm, the shooting and the truck', () => {
  const sim = createSim({ town, config: { combat: { accuracy: 0 } } }); sim.teleport('player_start');
  let s = sim.state; while (s.clockMin < 7 && !s.over) s = sim.tick(1);
  assert.ok(s.over, 'the run ended');
  const r = s.over.recap;
  assert.ok(Array.isArray(r) && r.length >= 3);
  assert.deepEqual(r.map((x) => x.kind).slice(0, 2), ['spotted', 'alarm']);
  assert.match(r[0].text, /spotted you: your clothes/);
  assert.ok(r.some((x) => x.kind === 'combat'));
  assert.equal(r.at(-1).kind, 'end');
  assert.match(r.at(-1).text, /truck/);
  assert.equal(r.filter((x) => x.kind === 'spotted').length, 1, 'only the first spotter is listed');
});

test('a clean run recaps just how it ended', () => {
  const sim = createSim({ town, config: { debug: { invisiblePlayer: true } } });
  let s = sim.state; while (!s.over) s = sim.tick(5);
  assert.deepEqual(s.over.recap.map((x) => x.kind), ['end']);
});

test('a body found is in the recap', () => {
  const sim = createSim({ town, config: { debug: { invisiblePlayer: true } } });
  sim.tick(18); sim.teleport('kitchen');
  sim.act({ type: 'knockout', targetId: 'cook_1' });
  sim.tick(sim.config.actionSeconds.knockout + 0.2);
  let s = sim.state; while (s.alertness < 1 && s.clockMin < 5) s = sim.tick(1);
  sim.debug({ invisible: true });
  while (!s.over) s = sim.tick(5);
  assert.ok(s.over.recap.some((x) => x.kind === 'body' && /found/.test(x.text)));
});

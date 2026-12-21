// Flow: a count of consecutive clean, unseen actions (queue item #22)
import { test } from 'node:test';
import assert from 'node:assert';
import { createSim } from '../src/sim/index.js';
import { makeTown } from '../src/town/world.js';

const town = makeTown();
const ghost = () => createSim({ town, config: { debug: { invisiblePlayer: true } } });

function chain(sim) {
  sim.teleport('kitchen');
  assert.ok(sim.act({ type: 'knockout', targetId: 'cook_1' })); sim.tick(1.4);
  assert.ok(sim.act({ type: 'drag', targetId: 'cook_1' }));
  const hide = sim.nearby().find((n) => n.type === 'hide_body'); assert.ok(sim.act(hide)); return sim.tick(1.2);
}

test('clean actions in a row, each within a few seconds of the last, build the flow count', () => {
  const sim = ghost();
  assert.deepEqual({ ...sim.state.flow }, { count: 0, left: 0, window: 4, best: 0 });
  const s = chain(sim);
  assert.equal(s.flow.count, 3);
  assert.equal(s.flow.best, 3);
  assert.ok(s.flow.left > 0 && s.flow.left <= 4);
});

test('flow lapses when you go idle for longer than the window', () => {
  const sim = ghost(); chain(sim);
  const s = sim.tick(sim.config.flow.window + 0.5);
  assert.equal(s.flow.count, 0);
  assert.equal(s.flow.best, 3, 'the best of the run is kept');
});

test('flow resets the moment someone can see you', () => {
  const sim = ghost();
  sim.teleport('kitchen'); sim.act({ type: 'knockout', targetId: 'cook_1' }); let s = sim.tick(1.4);
  assert.equal(s.flow.count, 1);
  sim.debug({ invisible: false }); s = sim.tick(0.2); // the other cooks are right there
  assert.equal(s.flow.count, 0);
});

test('an action done in plain sight does not count', () => {
  const sim = createSim({ town }); // visible
  sim.teleport('kitchen'); sim.act({ type: 'knockout', targetId: 'cook_1' });
  const s = sim.tick(1.4);
  assert.equal(s.flow.count, 0);
});

test('moving and opening doors are not actions for flow', () => {
  const sim = ghost(); sim.teleport('kitchen'); sim.act({ type: 'exit' });
  assert.equal(sim.tick(0.2).flow.count, 0);
});

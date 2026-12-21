// over.result and state.prompt (queue item #8)
import { test } from 'node:test';
import assert from 'node:assert';
import { createSim } from '../src/sim/index.js';
import { makeTown } from '../src/town/world.js';

const town = makeTown();
const ghost = () => createSim({ town, config: { debug: { invisiblePlayer: true } } });
const finish = (sim) => sim.tick(sim.config.actionSeconds.knockout + 0.2);

function takeGeneral(sim) {
  sim.tick(17.2 * 60); sim.debug({ outfit: 'server' }); sim.teleport('balcony');
  assert.ok(sim.act({ type: 'knockout', targetId: 'general' }));
  return finish(sim);
}

test('no prompt while the general is up; once he is down the prompt asks you to slip away', () => {
  const sim = ghost();
  assert.equal(sim.state.prompt, null);
  const s = takeGeneral(sim);
  assert.match(s.prompt, /Slip away/);
});

test('slipping away after the general is down ends the run as complete', () => {
  const sim = ghost(); takeGeneral(sim);
  sim.act({ type: 'exit' }); sim.teleport('player_start');
  assert.ok(sim.act({ type: 'exfil' }));
  assert.equal(sim.state.over.result, 'complete');
  assert.equal(sim.state.prompt, null, 'no prompt once it is over');
});

test('the truck leaving with the general up is "truck_left"', () => {
  const sim = ghost(); let s = sim.state;
  while (!s.over) s = sim.tick(5);
  assert.equal(s.over.result, 'truck_left');
});

test('the truck leaving after the general is down is still complete', () => {
  const sim = ghost(); takeGeneral(sim);
  let s = sim.state; while (!s.over) s = sim.tick(5);
  assert.equal(s.over.reason, 'truck_departed');
  assert.equal(s.over.result, 'complete');
});

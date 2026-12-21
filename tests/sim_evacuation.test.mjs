// Evacuation takes time (queue item #4): the truck leaves ~90 s after the leadership is aboard, not at once
import { test } from 'node:test';
import assert from 'node:assert';
import { createSim } from '../src/sim/index.js';
import { makeTown } from '../src/town/world.js';

const town = makeTown();

test('after the shooting starts the truck waits for boarding before it leaves', () => {
  const sim = createSim({ town, config: { combat: { accuracy: 0 } } }); sim.teleport('player_start'); // riflemen miss: this test is about the truck, not marksmanship
  let s = sim.state, aboardAt = null, combatAt = null;
  while (!s.over && s.clockMin < 12) {
    s = sim.tick(1);
    if (s.evac && combatAt == null) combatAt = s.clockMin * 60;
    if (s.evac?.boarded && aboardAt == null) { aboardAt = s.clockMin * 60; assert.ok(!s.over, 'not gone the moment they are aboard'); assert.ok(s.evac.leavesIn > 0); }
  }
  assert.ok(aboardAt != null && s.over, 'everyone boarded and the truck left');
  assert.equal(s.over.reason, 'truck_departed');
  const wait = s.over.minute * 60 - aboardAt;
  assert.ok(wait >= sim.config.evac.boardSeconds - 1.5, `waited ${wait.toFixed(1)} s`);
  assert.ok(s.over.minute * 60 - combatAt >= sim.config.evac.boardSeconds, 'longer than boarding alone');
});

test('there is no evacuation info before the shooting starts', () => {
  assert.equal(createSim({ town }).state.evac, null);
});

test('the boarding time is configurable', () => {
  const run = (boardSeconds) => { const sim = createSim({ town, config: { evac: { boardSeconds }, combat: { accuracy: 0 } } }); sim.teleport('player_start'); let s = sim.state; while (!s.over && s.clockMin < 12) s = sim.tick(1); return s.over.minute; };
  assert.ok(run(10) < run(90));
});

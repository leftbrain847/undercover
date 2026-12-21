// The challenge beat (queue item #3): slower suspicion in rooms, and "who are you?" before the alarm
import { test } from 'node:test';
import assert from 'node:assert';
import { createSim } from '../src/sim/index.js';
import { makeTown } from '../src/town/world.js';

const town = makeTown();
const who = (s, id) => s.people.find((p) => p.id === id);

function kitchenSus(config) {
  const sim = createSim({ town, config });
  sim.teleport('kitchen');
  let s; for (let i = 0; i < 4; i++) s = sim.tick(0.2);
  return who(s, 'cook_1').suspicion;
}

test('suspicion builds more slowly inside a room', () => {
  const slow = kitchenSus({}), fast = kitchenSus({ suspicion: { roomMult: 1 } });
  assert.ok(slow > 0 && slow < fast, `room ${slow} vs open ${fast}`);
});

test('a watcher at full suspicion challenges you first and only raises the alarm after a few seconds', () => {
  const sim = createSim({ town });
  sim.teleport('kitchen');
  let s, challengedAt = null;
  for (let i = 0; i < 400 && !s?.stats.alarms; i++) {
    s = sim.tick(0.2);
    if (challengedAt == null && s.people.some((p) => p.challenge)) { challengedAt = s.clockMin * 60; assert.equal(s.stats.alarms, 0, 'no alarm yet'); assert.ok(s.log.some((l) => /who are you/.test(l.text))); }
  }
  assert.ok(challengedAt != null, 'a challenge happened');
  assert.ok(s.stats.alarms >= 1, 'then the alarm');
  assert.ok(s.clockMin * 60 - challengedAt >= sim.config.challenge.seconds - 0.5, 'a few seconds in between');
});

test('slipping out of sight during the challenge defuses it', () => {
  const sim = createSim({ town });
  sim.teleport('kitchen');
  let s; for (let i = 0; i < 400 && !s?.people.some((p) => p.challenge); i++) s = sim.tick(0.2);
  const w = s.people.find((p) => p.challenge);
  assert.ok(w, 'challenged');
  sim.debug({ invisible: true });
  s = sim.tick(0.4);
  assert.equal(who(s, w.id).challenge, null);
  assert.ok(who(s, w.id).suspicion <= sim.config.challenge.fallback);
  assert.equal(s.stats.alarms, 0);
});

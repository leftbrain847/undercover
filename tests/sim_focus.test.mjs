// state.focus: the look-at point from a fixed priority list (queue item #10)
import { test } from 'node:test';
import assert from 'node:assert';
import { createSim } from '../src/sim/index.js';
import { makeTown } from '../src/town/world.js';

const town = makeTown();
const ghost = (o = {}) => createSim({ town, config: { debug: { invisiblePlayer: true }, ...o } });
const who = (s, id) => s.people.find((p) => p.id === id);

test('nothing to look at: focus is null (follow the street)', () => {
  const sim = ghost(); sim.teleport('entry');
  assert.equal(sim.tick(0.2).focus, null);
});

test('a target within 20 m is the focus, and not beyond it', () => {
  const sim = ghost(); let s = sim.state;
  while (s.clockMin < 0.8) s = sim.tick(1); // the general has arrived at the convoy stop
  const g = who(s, 'general');
  sim.teleport({ x: g.x + 10, z: g.z });
  s = sim.tick(0.1);
  assert.equal(s.focus?.kind, 'target');
  assert.ok(['general', 'colonel', 'major'].includes(s.focus.id));
  sim.teleport('entry'); assert.equal(sim.tick(0.1).focus, null);
});

test('a suspicious watcher beats a target', () => {
  const sim = createSim({ town }); let s = sim.state;
  while (s.clockMin < 0.8) s = sim.tick(1);
  const g = who(s, 'general'); sim.teleport({ x: g.x + 8, z: g.z });
  let seen = null;
  for (let i = 0; i < 60 && !seen; i++) { s = sim.tick(0.2); if (s.focus?.kind === 'watcher') seen = s; }
  assert.ok(seen, 'a watcher became the focus');
  const w = who(seen, seen.focus.id);
  assert.ok(w.suspicion >= sim.config.focus.suspicious);
  assert.equal(seen.focus.x, w.x);
});

test('in combat the gun aimed at you comes first', () => {
  const sim = createSim({ town, config: { combat: { accuracy: 0 } } }); sim.teleport('player_start');
  let s = sim.state, gun = null;
  for (let i = 0; i < 400 && !gun; i++) { s = sim.tick(0.2); if (s.focus?.kind === 'gun') gun = s; }
  assert.ok(gun, 'a rifleman took aim');
  assert.equal(gun.alert, 'combat');
  assert.equal(who(gun, gun.focus.id).anim, 'aim');
});

test('carrying a body with nobody watching: the nearest free stash', () => {
  const sim = ghost(); sim.teleport('kitchen');
  sim.act({ type: 'knockout', targetId: 'cook_1' }); sim.tick(1.4); sim.act({ type: 'drag', targetId: 'cook_1' });
  sim.act({ type: 'exit' }); sim.teleport('entry');
  const s = sim.tick(3); // whoever found the body in the kitchen has calmed down
  assert.equal(s.focus?.kind, 'stash');
  const st = s.stashes.find((x) => x.id === s.focus.id);
  assert.ok(st && st.used < st.capacity);
  const best = Math.min(...s.stashes.filter((x) => x.used < x.capacity).map((x) => Math.hypot(x.x - s.player.x, x.z - s.player.z)));
  assert.ok(Math.abs(Math.hypot(st.x - s.player.x, st.z - s.player.z) - best) < 1e-6, 'the nearest one');
});

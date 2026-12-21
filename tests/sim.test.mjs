// The sim, end to end: the scripted day plays out on its own, and the main ways to play it work.
import { test } from 'node:test';
import assert from 'node:assert';
import { createSim } from '../src/sim/index.js';
import { makeTown } from '../src/town/world.js';

const town = makeTown(); // build the walk grid once for every test
const ghost = () => createSim({ town, config: { debug: { invisiblePlayer: true } } });
const runTo = (sim, min, step = 2) => { let s = sim.state; while (s.clockMin < min && !s.over) s = sim.tick(step); return s; };
const who = (s, id) => s.people.find((p) => p.id === id);
const obj = (s, id) => s.objectives.find((o) => o.id === id).status;
const finish = (sim) => sim.tick(sim.config.actionSeconds.free + 0.2); // let a timed action play out

test('with nobody interfering, the day runs on schedule and the general leaves at minute 20', () => {
  const sim = ghost(), seen = [];
  let s = sim.state;
  while (!s.over) { s = sim.tick(5); seen.push(...s.log.map((l) => l.text)); if (Math.abs(s.clockMin - 4) < 0.05) assert.equal(who(s, 'general').room, 'tribunal_room'); if (Math.abs(s.clockMin - 13) < 0.05) assert.equal(who(s, 'general').anim, 'sit'); if (Math.abs(s.clockMin - 17) < 0.05) assert.equal(who(s, 'general').room, 'balcony'); }
  assert.ok(seen.some((t) => t.includes('GUILTY')));
  assert.ok(seen.some((t) => t.includes('execution goes ahead')));
  assert.equal(s.over.reason, 'truck_departed');
  assert.ok(s.over.minute >= 19.99);
  assert.equal(obj(s, 'kill_general'), 'failed');
  assert.equal(obj(s, 'free_prisoner'), 'failed');
  assert.equal(s.over.score.parts.alarms, 0);
});

test('the bodyguards hang back in the dining room while the general smokes on the balcony', () => {
  const s = runTo(ghost(), 17.3);
  assert.equal(who(s, 'general').room, 'balcony');
  assert.equal(who(s, 'bodyguard_1').room, 'dining_room');
  assert.equal(who(s, 'bodyguard_2').room, 'dining_room');
});

test('the player starts unseen and has a moment to move', () => {
  const sim = createSim({ town });
  const s = runTo(sim, 0.5, 1);
  assert.equal(s.alert, 'calm');
  assert.ok(s.people.every((p) => p.suspicion === 0));
});

test('standing in your own clothes in the plaza gets you spotted, and a rifleman starts a firefight', () => {
  const s = runTo(createSim({ town }), 3, 1);
  assert.ok(s.stats.alarms >= 1);
  assert.ok(s.over, 'the leadership ran for the truck and left');
  assert.equal(s.over.reason, 'truck_departed');
  assert.equal(obj(s, 'kill_general'), 'failed');
});

test('knock out both escorts on the march and free your comrade: he escapes, and the leadership notices later', () => {
  const sim = ghost();
  let s = runTo(sim, 6.6, 1); // the prisoner is being marched to the execution
  for (const id of ['escort_1', 'escort_2']) {
    s = sim.teleport(who(s, id));
    assert.ok(sim.act({ type: 'knockout', targetId: id }), `knockout ${id}`);
    s = finish(sim);
  }
  s = sim.teleport(who(s, 'prisoner'));
  assert.ok(sim.act({ type: 'free', targetId: 'prisoner' }));
  finish(sim);
  s = runTo(sim, 10, 1);
  assert.equal(who(s, 'prisoner').escaped, true);
  assert.equal(obj(s, 'free_prisoner'), 'done');
  assert.equal(s.warned, true);
});

test('the escort has to be dealt with before you can free him', () => {
  const sim = ghost();
  let s = runTo(sim, 6.6, 1);
  sim.teleport(who(s, 'prisoner'));
  assert.equal(sim.act({ type: 'free', targetId: 'prisoner' }), false);
  assert.ok(sim.nearby().some((n) => n.type === 'free' && n.disabled));
});

test('poisoning the soup pot kills the major as an accident when he tastes it', () => {
  const sim = ghost();
  sim.teleport('crates_market');
  assert.ok(sim.act({ type: 'pick_up', itemId: 'poison_vial' }));
  sim.teleport('kitchen');
  assert.ok(sim.act({ type: 'use_item', itemId: 'poison_vial', targetId: 'soup_pot' }));
  finish(sim);
  const s = runTo(sim, 11.2, 1);
  const major = who(s, 'major');
  assert.equal(major.alive, false);
  assert.equal(obj(s, 'kill_major'), 'done');
  assert.equal(s.stats.alarms, 0);
});

test('poisoning the pot in plain view of the cooks raises the alarm', () => {
  const sim = createSim({ town });
  sim.debug({ items: ['poison_vial'] });
  sim.teleport('kitchen');
  sim.tick(0.2);
  sim.act({ type: 'use_item', itemId: 'poison_vial', targetId: 'soup_pot' });
  assert.ok(finish(sim).stats.alarms >= 1);
});

test('dressed as a waiter, you can catch the general alone on the balcony: Silent Assassin', () => {
  const sim = ghost();
  runTo(sim, 17.2, 1); // the waiter has served him and gone back to the kitchen
  sim.debug({ outfit: 'waiter', invisible: false });
  sim.teleport('balcony');
  assert.ok(sim.act({ type: 'eliminate', targetId: 'general' }));
  let s = finish(sim);
  assert.equal(who(s, 'general').alive, false);
  sim.act({ type: 'exit' });
  sim.teleport('player_start'); sim.debug({ invisible: true });
  assert.ok(sim.act({ type: 'exfil' }));
  s = sim.state;
  assert.equal(s.over.reason, 'exfil');
  assert.equal(obj(s, 'kill_general'), 'done');
  assert.equal(s.over.score.rating, 'Silent Assassin');
});

test('the general knows his own uniform: wearing an officer outfit near a jailer gets seen through, near a private it does not', () => {
  const near = (otherId, outfit, min) => {
    const sim = ghost();
    const s = runTo(sim, min, 1);
    sim.debug({ outfit, invisible: false });
    sim.teleport(who(s, otherId).room ?? who(s, otherId));
    for (let i = 0; i < 10; i++) sim.tick(0.2);
    return who(sim.state, otherId).suspicion;
  };
  assert.ok(near('jailer', 'officer', 0.2) > 0.5, 'the jailer sees through a fake officer');
  assert.equal(near('gate_guard_1', 'officer', 0.2), 0, 'a private salutes a fake officer');
});

test('a shot fired starts combat and the leadership flees early', () => {
  const sim = ghost();
  let s = runTo(sim, 4, 1);
  sim.teleport(who(s, 'patrol_1').room ?? who(s, 'patrol_1'));
  assert.ok(sim.act({ type: 'knockout', targetId: 'patrol_1' }));
  finish(sim);
  assert.ok(sim.act({ type: 'take_gun', targetId: 'patrol_1' }));
  sim.teleport('convoy_stop'); sim.debug({ invisible: false });
  assert.ok(sim.act({ type: 'shoot', targetId: 'gate_guard_1' }));
  s = sim.tick(0.2);
  assert.equal(s.alert, 'combat');
  assert.equal(s.stats.shots, 1);
  s = runTo(sim, 20, 1);
  assert.ok(s.over.reason === 'player_killed' || s.over.minute < 20, `ended ${s.over.reason} at ${s.over.minute}`);
  assert.equal(obj(s, 'kill_general'), 'failed');
});

test('a takedown takes time: the player is locked in, the victim is seized, then drops', () => {
  const sim = ghost();
  sim.teleport('kitchen');
  assert.ok(sim.act({ type: 'knockout', targetId: 'cook_1' }));
  let s = sim.tick(0.3);
  assert.equal(s.player.busy.type, 'knockout');
  assert.ok(s.player.busy.progress > 0 && s.player.busy.progress < 1);
  assert.equal(who(s, 'cook_1').anim, 'seized');
  assert.equal(who(s, 'cook_1').conscious, true);
  assert.deepEqual(sim.nearby(), [], 'no other actions mid-takedown');
  assert.equal(sim.act({ type: 'exit' }), false);
  const before = { x: s.player.x, z: s.player.z };
  sim.act({ type: 'move', dx: 1, dz: 0 }); s = sim.tick(0.3);
  assert.deepEqual({ x: s.player.x, z: s.player.z }, before, 'the stick does nothing mid-takedown');
  s = finish(sim);
  assert.equal(s.player.busy, null);
  assert.equal(who(s, 'cook_1').conscious, false);
  assert.equal(who(s, 'cook_1').anim, 'down');
});

test('anyone who sees a takedown while it plays raises the alarm', () => {
  const sim = ghost();
  sim.teleport('kitchen');
  sim.act({ type: 'knockout', targetId: 'cook_1' });
  sim.tick(0.3);
  sim.debug({ invisible: false }); // cook_2, the major and the waiter are standing right there
  const s = finish(sim);
  assert.ok(s.stats.alarms >= 1);
});

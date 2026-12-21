// The sim, end to end: the scripted day plays out on its own, and the main ways to play it work.
import { test } from 'node:test';
import assert from 'node:assert';
import { createSim } from '../src/sim/index.js';
import { makeTown } from '../src/town/world.js';

const town = makeTown(); // build the walk grid once for every test
const ALL = ['knockout', 'eliminate', 'take_outfit', 'take_gun', 'drag', 'drop', 'hide_body', 'pick_up', 'equip', 'use_item', 'shoot', 'free', 'enter', 'exit', 'exfil'];
const ghost = (o = {}) => createSim({ town, config: { debug: { invisiblePlayer: true }, ...o } });
const ghostAll = () => ghost({ actions: ALL }); // items, poison and guns are built but switched off for tonight's MVP
const runTo = (sim, min, step = 2) => { let s = sim.state; while (s.clockMin < min && !s.over) s = sim.tick(step); return s; };
const who = (s, id) => s.people.find((p) => p.id === id);
const obj = (s, id) => s.objectives.find((o) => o.id === id).status;
// you start at the perimeter entry now (#14); these tests are about standing out in the plaza, so they start there
const plaza = (config) => { const sim = createSim({ town, config }); sim.teleport('player_start'); return sim; };
const finish = (sim) => sim.tick(sim.config.actionSeconds.free + 0.2); // let a timed action play out

test('with nobody interfering, the day runs on schedule and the general leaves at minute 20', () => {
  const sim = ghost(), seen = [];
  let s = sim.state;
  while (!s.over) { s = sim.tick(5); seen.push(...s.log.map((l) => l.text)); if (Math.abs(s.clockMin - 4) < 0.05) assert.equal(who(s, 'general').room, 'tribunal_room'); if (Math.abs(s.clockMin - 13) < 0.05) assert.equal(who(s, 'general').anim, 'sit'); if (Math.abs(s.clockMin - 17) < 0.05) assert.equal(who(s, 'general').room, 'balcony'); }
  assert.ok(seen.some((t) => t.includes('GUILTY')));
  assert.ok(seen.some((t) => t.includes('execution goes ahead')));
  assert.equal(s.over.reason, 'truck_departed');
  assert.ok(s.over.minute >= 19.99);
  assert.equal(obj(s, 'take_general'), 'failed');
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
  const s = runTo(plaza({ combat: { accuracy: 0 } }), 7, 1); // riflemen miss, so you outlive the longer evacuation (#4); the evacuation takes ~90 s of boarding plus the walk (#4), so the truck leaves a few minutes in
  assert.ok(s.stats.alarms >= 1);
  assert.ok(s.over, 'the leadership ran for the truck and left');
  assert.equal(s.over.reason, 'truck_departed');
  assert.equal(obj(s, 'take_general'), 'failed');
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

test('(items, off tonight) poisoning the soup pot takes down Colonel Ruffo as an accident when he tastes it', () => {
  const sim = ghostAll();
  sim.teleport('crates_market');
  assert.ok(sim.act({ type: 'pick_up', itemId: 'poison_vial' }));
  sim.teleport('kitchen');
  assert.ok(sim.act({ type: 'use_item', itemId: 'poison_vial', targetId: 'soup_pot' }));
  finish(sim);
  const s = runTo(sim, 11.2, 1);
  const major = who(s, 'major');
  assert.equal(major.alive, false);
  assert.equal(obj(s, 'take_ruffo'), 'done');
  assert.equal(s.stats.alarms, 0);
});

test('(items, off tonight) poisoning the pot in plain view of the cooks raises the alarm', () => {
  const sim = createSim({ town, config: { actions: ALL } });
  sim.debug({ items: ['poison_vial'] });
  sim.teleport('kitchen');
  sim.tick(0.2);
  sim.act({ type: 'use_item', itemId: 'poison_vial', targetId: 'soup_pot' });
  assert.ok(finish(sim).stats.alarms >= 1);
});

test('dressed as a server, you can catch the general alone on the balcony and tackle him: Silent Assassin', () => {
  const sim = ghost();
  runTo(sim, 17.2, 1); // the server has brought his drink and gone back to the kitchen
  sim.debug({ outfit: 'server', invisible: false });
  sim.teleport('balcony');
  assert.ok(sim.act({ type: 'knockout', targetId: 'general' }));
  let s = finish(sim);
  assert.equal(who(s, 'general').conscious, false);
  sim.act({ type: 'exit' });
  sim.teleport('entry'); sim.debug({ invisible: true });
  assert.ok(sim.act({ type: 'exfil' }));
  s = sim.state;
  assert.equal(s.over.reason, 'exfil');
  assert.equal(obj(s, 'take_general'), 'done');
  assert.equal(s.over.score.rating, 'Silent Assassin');
});

test("a colonel's uniform is seen through by a sergeant up close, but a private just salutes", () => {
  const near = (otherId, outfit, min) => {
    const sim = ghost();
    const s = runTo(sim, min, 1);
    sim.debug({ outfit, invisible: false });
    sim.teleport(who(s, otherId).room ?? who(s, otherId));
    for (let i = 0; i < 10; i++) sim.tick(0.2);
    return who(sim.state, otherId).suspicion;
  };
  assert.ok(near('jailer', 'colonel', 0.2) > 0.5, 'Sergeant Pardo sees through a fake colonel');
  assert.equal(near('gate_guard_1', 'colonel', 0.2), 0, 'a private salutes a fake colonel');
});

test('(guns, off tonight) a shot fired starts combat and the leadership flees early', () => {
  const sim = ghostAll();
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
  assert.equal(obj(s, 'take_general'), 'failed');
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

test('tonight the player can only tackle, change clothes, move and hide bodies, free the prisoner and use doors', () => {
  const sim = ghost();
  sim.teleport('kitchen');
  const types = new Set(sim.nearby().map((n) => n.type));
  assert.ok(types.has('knockout'));
  for (const t of ['eliminate', 'pick_up', 'use_item', 'shoot']) assert.ok(!types.has(t), t);
  assert.equal(sim.act({ type: 'eliminate', targetId: 'cook_1' }), false);
});

test('a higher rank in your own chain stops and questions you; other chains do not', () => {
  const sus = (otherId, outfit, min) => {
    const sim = ghost(); const s = runTo(sim, min, 1);
    sim.debug({ outfit, invisible: false });
    sim.teleport(who(s, otherId).room ?? who(s, otherId));
    for (let i = 0; i < 10; i++) sim.tick(0.2);
    return who(sim.state, otherId).suspicion;
  };
  assert.ok(sus('cook_1', 'line_cook', 0.2) > 0, 'the chef questions a line cook');
  assert.equal(sus('cook_2', 'chef', 0.2), 0, 'a line cook does not question the chef');
  assert.equal(sus('cook_1', 'bus_boy', 0.2), 0, 'the chef does not question a bus boy');
  assert.ok(sus('jailer', 'private', 0.2) > 0, 'a sergeant questions a private');
});

test('a body found raises alertness for the rest of the run but does not end it', () => {
  const sim = ghost();
  let s = runTo(sim, 0.3, 1);
  sim.teleport('kitchen');
  sim.act({ type: 'knockout', targetId: 'cook_1' });
  s = runTo(sim, 1, 1); // the other cooks see him lying there
  assert.equal(s.alertness, 1);
  assert.equal(s.over, null);
  assert.ok(['search', 'suspicious', 'calm'].includes(s.alert));
});

test('no loose items are shown while picking up is switched off', () => {
  assert.deepEqual(createSim({ town }).state.items, []);
  assert.ok(createSim({ town, config: { actions: ALL } }).state.items.length > 0);
});

test('crates and closets are solid: the player cannot walk onto one', () => {
  const sim = ghost();
  const c = town.data.stashes.crate_plaza.at, at = { x: c[0] * town.U, z: c[1] * town.U };
  sim.teleport({ x: at.x - 3, z: at.z });
  sim.act({ type: 'move', dx: 1, dz: 0 });
  for (let i = 0; i < 20; i++) {
    const s = sim.tick(0.2);
    assert.ok(!(Math.abs(s.player.x - at.x) < 0.6 && Math.abs(s.player.z - at.z) < 0.6), `walked onto the crate at tick ${i}`);
  }
});

test('carry a body into the kitchen and hide it in the pantry; ▼ offers hiding before dropping', () => {
  const sim = ghost();
  sim.teleport('kitchen');
  sim.act({ type: 'knockout', targetId: 'cook_1' }); finish(sim);
  assert.ok(sim.act({ type: 'drag', targetId: 'cook_1' }));
  const types = sim.nearby().map((n) => n.type);
  assert.ok(types.indexOf('hide_body') >= 0 && types.indexOf('hide_body') < types.indexOf('drop'));
  assert.ok(sim.act({ type: 'hide_body', stashId: 'pantry_kitchen' }));
  const s = finish(sim);
  assert.equal(who(s, 'cook_1').hidden, true);
  assert.equal(s.stashes.find((x) => x.id === 'pantry_kitchen').used, 1);
});

test('the state lists every stash with its spot and how full it is', () => {
  const s = ghost().state;
  assert.ok(s.stashes.length >= 12);
  for (const st of s.stashes) assert.ok(Number.isFinite(st.x) && Number.isFinite(st.z) && st.capacity > 0, st.id);
});

test('quick hide: carrying a body outdoors where nobody can see you, ▼ hides it right there', () => {
  const sim = ghost();
  let s = runTo(sim, 2.5, 1);
  const v = who(s, 'patrol_2'); sim.teleport({ x: v.x - 1, z: v.z });
  sim.act({ type: 'move', dx: 1, dz: 0 }); sim.tick(0.05); sim.act({ type: 'move', dx: 0, dz: 0 });
  assert.ok(sim.act({ type: 'knockout', targetId: 'patrol_2' })); finish(sim);
  assert.ok(sim.act({ type: 'drag', targetId: 'patrol_2' }));
  const hide = sim.nearby().find((n) => n.type === 'hide_body');
  assert.ok(hide, 'hide offered');
  assert.ok(sim.act(hide)); s = finish(sim);
  assert.equal(who(s, 'patrol_2').hidden, true);
});

test('dropping a dragged body leaves it just behind the hero, not thrown ahead', () => {
  const sim = ghost();
  let s = runTo(sim, 2.5, 1);
  const v = who(s, 'patrol_2'); sim.teleport({ x: v.x - 1, z: v.z });
  sim.act({ type: 'move', dx: 1, dz: 0 }); sim.tick(0.05); sim.act({ type: 'move', dx: 0, dz: 0 });
  sim.act({ type: 'knockout', targetId: 'patrol_2' }); finish(sim);
  sim.act({ type: 'drag', targetId: 'patrol_2' });
  assert.ok(sim.act({ type: 'drop' }));
  s = sim.state; const b = who(s, 'patrol_2'), p = s.player;
  const ahead = (b.x - p.x) * Math.sin(p.heading) + (b.z - p.z) * Math.cos(p.heading);
  assert.ok(ahead < 0, 'body lies behind the hero');
});

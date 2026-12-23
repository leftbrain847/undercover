// The accidents as things you watch: what the sim does with them (where the general ends up) and how each one plays (src/render/falls.js).
import { test } from 'node:test';
import assert from 'node:assert';
import { createSim } from '../src/sim/index.js';
import { PLAY, gameConfig, mergeConfig } from '../src/sim/config.js';
import { makeTown } from '../src/town/world.js';
import { FALLS, REACT, railFall, blastFall, toastHit, chandelierAt, createFalls, poseFalls, poseReactions } from '../src/render/falls.js';
import { TOWN3D } from '../src/render/town3d.js';
import DAY from '../data/day.json' with { type: 'json' };

const town = makeTown();
const run = (sim, minutes, dt = 0.5) => { let s = sim.state; while (!s.over && s.clockMin < minutes) s = sim.tick(dt); return s; };
const step = (sim, seconds, dt = 0.2) => { for (let t = 0; t < seconds; t += dt) sim.tick(dt); };
const offer = (sim, type) => sim.nearby().find((n) => n.type === type);
const rail = DAY.accidents.find((a) => a.id === 'balcony_rail');
function loosened(config) { const sim = createSim({ town, config }); sim.debug({ invisible: true }); sim.teleport('balcony'); sim.act(offer(sim, 'sabotage')); step(sim, 3); assert.deepEqual(sim.state.sabotaged, ['balcony_rail']); sim.teleport({ x: 85, z: 140 }); return sim; }
const landing = () => { const d = town.door(rail.lands.place); return { x: d.x + Math.sin(d.heading) * rail.lands.out, z: d.z + Math.cos(d.heading) * rail.lands.out, d }; };

for (const [name, config] of [['the game', gameConfig()], ['PLAY', mergeConfig(PLAY)]]) test(`after minute 17 the general lies in the street, dead by accident and nobody blamed (${name})`, () => {
  const s = run(loosened(config), 17.3), g = s.people.find((p) => p.id === 'general'), L = landing();
  assert.ok(!g.alive && g.accident); assert.equal(g.room, null, 'outdoors'); assert.ok(Math.hypot(g.x - L.x, g.z - L.z) < 0.01, `${g.x},${g.z}`); assert.ok(town.walkable(g.x, g.z));
  assert.ok(rail.lands.out > TOWN3D.balcony.depth + 1, 'clear of the slab'); assert.equal(s.stats.alarms, 0); assert.equal(s.stats.bodiesFound, 0); assert.deepEqual(s.felled.balcony_rail.map((v) => [v.id, v.from.room]), [['general', 'balcony']]);
});

test('the body in the street is a body like any other: found as an accident, dragged and hidden', () => {
  const sim = loosened(gameConfig()); run(sim, 17.2); const g = () => sim.state.people.find((p) => p.id === 'general');
  step(sim, 30); assert.equal(sim.state.stats.bodiesFound, 0);
  sim.teleport({ x: g().x, z: g().z }); const drag = sim.nearby().find((n) => n.type === 'drag' && n.targetId === 'general'); assert.ok(drag, 'offered'); assert.ok(sim.act(drag)); assert.equal(sim.state.player.carrying, 'general');
  const hide = offer(sim, 'hide_body'); assert.ok(hide, 'can be hidden'); assert.ok(sim.act(hide)); step(sim, 6); assert.ok(g().hidden);
});

const anchors = { balcony: { x: 10, z: 20, y: 5, heading: Math.PI / 2 }, half: 0.9, to: { x: 12.4, z: 20 }, ground: () => 0 };

test('the fall: from the balcony, over the edge, down an arc to where the sim has him, never under the ground', () => {
  const F = FALLS.balcony_rail; let last = 9;
  for (let a = 0; a < F.end; a += 0.02) { const m = railFall(a, anchors).man; assert.ok(m.y > -0.3, `${a}: ${m.y}`); if (a >= F.drop && a < F.land) { assert.ok(m.y <= last + 0.02, 'going down'); last = m.y; } if (a < F.tip) assert.equal(m.y, 5); }
  const down = railFall(F.land + 0.01, anchors).man; assert.ok(Math.abs(down.x - 12.4) < 0.01 && Math.abs(down.y) < 0.3); assert.equal(down.alive, false);
  assert.equal(railFall(Infinity, anchors).man, null);
});

test('an accident plays once from when it springs; its sounds come once; a skipped or rewound one is simply done', () => {
  const falls = createFalls(), s = { sprung: ['balcony_rail'] }, heard = [];
  for (let i = 0; i < 40; i++) heard.push(...falls.update(s, 0.1).map((e) => e.kind)); assert.deepEqual(heard, ['crack', 'thud']);
  falls.update({ sprung: [] }, 0.1); assert.equal(falls.age('balcony_rail'), null); falls.update(s, 0.1); falls.finish('balcony_rail'); assert.deepEqual(falls.update(s, 0.1), []);
});

test('the posed man is the one the sim felled, and a body carried off is left to the carrying', () => {
  const falls = createFalls(), s = { sprung: ['balcony_rail'], felled: { balcony_rail: [{ id: 'general' }] }, people: [{ id: 'general', x: 12.4, z: 20 }], player: {} };
  falls.update(s, 0); const drawn = [{ id: 'general', alive: false }];
  assert.ok(poseFalls(drawn, s, falls, anchors).people[0].y === 5); assert.equal(poseFalls(drawn, { ...s, player: { carrying: 'general' } }, falls, anchors).people[0], drawn[0]);
});

test('the cannon throws both officers away from it, side by side on open ground, and the clean run stays clean', () => {
  const sim = createSim({ town, config: gameConfig() }); sim.debug({ invisible: true }); sim.teleport('cannon'); sim.act(offer(sim, 'sabotage')); step(sim, 3); sim.teleport({ x: 85, z: 140 });
  const s = run(sim, 8.7), felled = s.felled.cannon, gun = town.where('cannon'), who = felled.map((v) => s.people.find((p) => p.id === v.id));
  assert.equal(felled.length, 2); assert.equal(s.stats.alarms, 0); assert.ok(s.people.find((p) => p.id === 'bodyguard_1').alive, 'Ortiz is unhurt');
  for (const [i, p] of who.entries()) { const from = felled[i].from; assert.ok(town.walkable(p.x, p.z)); assert.ok(Math.hypot(p.x - gun.x, p.z - gun.z) > Math.hypot(from.x - gun.x, from.z - gun.z) + 0.5, `${p.id} further off`); }
  assert.ok(Math.hypot(who[0].x - who[1].x, who[0].z - who[1].z) > 0.5, 'not one on top of the other');
});

test('thrown by the cannon: on his feet until it goes off, through the air over backwards, down on his back where the sim has him', () => {
  const F = FALLS.cannon, from = { x: 0, z: 0, heading: 1 }, to = { x: 0, z: 2, heading: Math.PI }, at = (age) => blastFall(age, { from, to, ground: () => 0 });
  assert.ok(at(0).alive && at(F.boom - 0.01).z === 0); const mid = at((F.boom + F.land) / 2); assert.ok(mid.air && mid.y > 0.5 && mid.pitch < -0.5, 'up and over backwards');
  const end = at(Infinity); assert.deepEqual([end.x, end.z, end.y, end.alive, end.play], [0, 2, 0, false, 'lie_back']);
});

test('the chandelier: he toasts until it lands on him, then he is face down at the table; the ring ends on the table', () => {
  const F = FALLS.chandelier;
  assert.deepEqual([toastHit(F.land - 0.01).act, toastHit(F.land - 0.01).alive], ['toast', true]); assert.deepEqual([toastHit(F.land).act, toastHit(F.land).alive], ['slump', false]);
  assert.equal(chandelierAt(0, 2.65).y, 2.65); assert.equal(chandelierAt(F.crack, 2.65).y, 2.65); assert.ok(chandelierAt((F.crack + F.land) / 2, 2.65).y > F.rest.y);
  assert.deepEqual(chandelierAt(Infinity, 2.65), { y: F.rest.y, z: F.rest.z, tilt: F.rest.tilt });
});

test('Ortiz, standing nearest, wears the soot, and keeps it wherever he goes', () => {
  const falls = createFalls(), s = { sprung: ['cannon'], felled: {}, people: [], player: {} }, gun = { x: 0, z: 0 }, anchors = { ground: () => 0, cannon: gun };
  const ortiz = { id: 'bodyguard_1', x: 3, z: 0, alive: true }, far = { id: 'bodyguard_2', x: 4, z: 0, alive: true };
  falls.update(s, 0); assert.ok(!poseFalls([ortiz, far], s, falls, anchors).people[0].soot, 'not before it goes off');
  falls.update(s, 1); const q = poseFalls([ortiz, far], s, falls, anchors); assert.deepEqual(q.people.map((p) => !!p.soot), [true, false]); assert.ok(q.smoke.length);
  falls.finish('cannon'); assert.ok(poseFalls([{ ...ortiz, x: 60 }], s, falls, anchors).people[0].soot); assert.equal(poseFalls([ortiz], s, falls, anchors).smoke.length, 0, 'the smoke clears');
  falls.update({ ...s, sprung: [] }, 0); assert.ok(!poseFalls([ortiz], { ...s, sprung: [] }, falls, anchors).people[0].soot, 'rewound');
});

test('people nearby flinch, look for a few seconds and carry on; the far, the alerted and the walking are left alone', () => {
  const falls = createFalls(), s = { sprung: ['cannon'], felled: {} }, spot = new Map([['cannon', { x: 0, z: 0 }]]);
  const man = (id, fields) => ({ id, x: 0, z: 4, heading: 0, anim: 'idle', alive: true, conscious: true, ...fields });
  const people = [man('a'), man('far', { z: 40 }), man('wary', { suspicion: 0.6 }), man('walker', { anim: 'walk', speed: 1 })];
  falls.update(s, 0); assert.equal(poseReactions(people, s, falls, spot)[0], people[0], 'not before it happens');
  falls.update(s, FALLS.cannon.heard + 0.1); let q = poseReactions(people, s, falls, spot);
  assert.equal(q[0].play, REACT.moves[0]); assert.ok(Math.abs(Math.abs(q[0].heading) - Math.PI) < 1e-9, 'turned to it'); assert.equal(q[1], people[1]); assert.equal(q[2], people[2]); assert.deepEqual([q[3].play, q[3].heading, q[3].face], [undefined, 0, 1]);
  falls.finish('cannon'); falls.update(s, 1); assert.equal(poseReactions(people, s, falls, spot)[0].play, REACT.moves[1], 'a skipped shot: they are still looking');
  falls.update(s, REACT.seconds); assert.equal(poseReactions(people, s, falls, spot)[0], people[0], 'and they carry on');
});

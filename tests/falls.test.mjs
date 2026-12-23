// The accidents as things you watch: what the sim does with them (where the general ends up) and how each one plays (src/render/falls.js).
import { test } from 'node:test';
import assert from 'node:assert';
import { createSim } from '../src/sim/index.js';
import { PLAY, gameConfig, mergeConfig } from '../src/sim/config.js';
import { makeTown } from '../src/town/world.js';
import { FALLS, railFall, createFalls, poseFalls } from '../src/render/falls.js';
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

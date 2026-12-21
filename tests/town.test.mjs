// The town: Boomtown's map builds as Undercover's walled town, and every walk the scripted day needs exists.
import { test } from 'node:test';
import assert from 'node:assert';
import { makeTown } from '../src/town/world.js';

const town = makeTown();
const near = (p, q, tol = 2.5) => Math.hypot(p.x - q.x, p.z - q.z) <= tol;

test('all 21 Boomtown places build, buildings get doors and open places do not', () => {
  assert.equal(town.plan.places.length, 21);
  for (const p of town.plan.places) assert.equal(!!p.door, town.plan.lots.find((l) => l.id === p.lot).use === 'building', `${p.id} door/open mismatch`); // open places are the lots that are not buildings
});

test('the four game places are cast and the rest are empty shells', () => {
  for (const role of ['tribunal', 'jail', 'execution_yard', 'residence']) assert.equal(town.byRole(role).length, 1, role);
  assert.equal(town.byRole('shell').length, 17);
});

test('every named spot and room resolves to walkable ground in metres', () => {
  for (const k of Object.keys(town.data.spots).filter((k) => !k.startsWith('$'))) {
    const p = town.spot(k); assert.ok(Number.isFinite(p.x) && Number.isFinite(p.z), k);
  }
  for (const k of Object.keys(town.data.rooms).filter((k) => !k.startsWith('$'))) {
    const r = town.room(k); assert.ok(town.plan.places.some((p) => p.id === r.place), k);
  }
});

// Every walk in the scripted day: convoy to tribunal, prisoner jail to tribunal, tribunal to the execution,
// execution to the residence, residence back to the truck, and the player's start into the town.
const LEGS = [
  ['convoy_stop', 'tribunal_room'], ['holding_cell', 'tribunal_room'], ['tribunal_room', 'execution_post'],
  ['execution_watch', 'dining_room'], ['dining_room', 'truck'], ['player_start', 'tribunal_room'], ['player_start', 'kitchen'],
];
for (const [a, b] of LEGS) {
  test(`route exists: ${a} -> ${b}`, () => {
    const r = town.route(a, b);
    assert.ok(r.pts.length >= 2, 'no route');
    assert.ok(near(r.pts.at(-1), town.where(b)), 'route stops short of its goal');
    assert.ok(r.length > 5 && r.length < 400, `odd length ${r.length.toFixed(1)} m`);
  });
}

// 2026-12-21: after the town became an engine spec, the sim asked town.where() for every stash every tick and each lookup scanned
// the grid for open ground: 10.5 ms a tick (0.05 before), which would eat a phone's frame
test('named spots are looked up once, not scanned for every tick, and callers get their own copy', async () => {
  const { createSim } = await import('../src/sim/index.js');
  const t = makeTown(); let scans = 0; const nearest = t.nearest; t.nearest = (...a) => { scans++; return nearest(...a); };
  const sim = createSim({ seed: 1, town: t }); const before = scans;
  for (let i = 0; i < 600; i++) sim.tick(1 / 60);
  assert.ok(scans - before <= 20, `${scans - before} grid scans in 600 ticks (should be about the handful of route endpoints)`);
  const a = t.where('crate_plaza'); a.x += 1000; assert.notEqual(t.where('crate_plaza').x, a.x, 'a caller changing its copy leaves the town alone');
});

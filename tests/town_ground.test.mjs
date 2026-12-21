// No invisible walls: every ground cell inside the town wall is a road, sidewalk, open lot, building, wall, water or a
// solid object. (The engine blocks unassigned ground but the renderer draws it as plain dirt: J, 2026-12-21.)
import { test } from 'node:test';
import assert from 'node:assert';
import { readFileSync } from 'node:fs';
import { makeTown } from '../src/town/world.js';
import { emptyCells, rectsOf, fill } from '../scripts/fill_ground.mjs';
import { planTown } from '../vendor/3d_engine/town_plan.js';

const town = makeTown(), spec = JSON.parse(readFileSync(new URL('../data/town_spec.json', import.meta.url)));

test('no cell inside the walls is left unassigned', () => {
  assert.equal(emptyCells(town.plan, spec).length, 0);
});

test('the area at the east park belt (x 29..38 m, z 2..7 m after the opening) is open ground', () => {
  for (const [x, z] of [[30, 3], [33, 4], [36, 5], [36, 2.5], [33, 6.5]]) assert.ok(town.walkable(x, z), `(${x}, ${z})`);
});

test('the fill script is repeatable: running it again changes nothing', () => {
  const again = fill(spec).spec;
  assert.deepEqual(again.lots, spec.lots);
});

test('rectsOf covers exactly the cells it is given', () => {
  const cells = [[1, 1], [2, 1], [3, 1], [1, 2], [2, 2], [5, 5]];
  const n = rectsOf(cells).reduce((a, r) => a + r.w * r.d, 0); assert.equal(n, cells.length);
});

test('the player can walk from the start to every named spot of the day', () => {
  const start = town.where('player_start');
  for (const k of Object.keys(town.data.spots).filter((k) => !k.startsWith('$') && k !== 'player_start')) {
    const to = town.where(k), r = town.route(start, to);
    assert.ok(r && Math.hypot(r.pts.at(-1).x - to.x, r.pts.at(-1).z - to.z) <= 2.5, `start to ${k}`);
  }
});

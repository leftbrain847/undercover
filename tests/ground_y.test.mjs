// J, 2026-12-21: people sank into raised ground (they stood at y = 0; sidewalks, lots and building floors are one curb up).
import { test } from 'node:test';
import assert from 'node:assert';
import { makeTown } from '../src/town/world.js';
import { createGroundFollower, GROUND } from '../src/render/ground_y.js';

const town = makeTown();
const LEGS = [['convoy_stop', 'tribunal_room'], ['holding_cell', 'tribunal_room'], ['tribunal_room', 'execution_post'], ['execution_watch', 'dining_room'], ['dining_room', 'truck'], ['player_start', 'tribunal_room'], ['player_start', 'kitchen']];

test('the surface is 0 on a road and one curb up on sidewalks, lots and building floors', () => {
  const curb = town.spec.street.curb;
  let road = 0, raised = 0;
  for (let x = 0; x < town.size.x; x += 1.25) for (let z = 0; z < town.size.z; z += 1.25) {
    if (!town.walkable(x, z)) continue;
    const y = town.surfaceY(x, z); assert.ok(y === 0 || Math.abs(y - curb) < 1e-6, `(${x}, ${z}) is ${y}`);
    if (y === 0) road++; else raised++;
  }
  assert.ok(road > 100 && raised > 100, `both exist (${road} road cells, ${raised} raised)`);
});

test('a person walking from a road onto a sidewalk ends at curb height, with a small ease and never sinking', () => {
  const curb = town.spec.street.curb, f = createGroundFollower();
  // walk east along z = 30 m... find a straight walk that crosses from a 0 cell to a raised one
  let a = null, b = null;
  outer: for (let z = 3; z < town.size.z; z += 2.5) for (let x = 1; x < town.size.x - 1; x += 0.5) {
    if (town.walkable(x, z) && town.walkable(x + 0.5, z) && town.surfaceY(x, z) === 0 && Math.abs(town.surfaceY(x + 0.5, z) - curb) < 1e-4) { a = { x: x - 3, z }; b = { x: x + 4, z }; break outer; }
  }
  assert.ok(a, 'found a curb to cross');
  let y = 0, worst = 0, dt = 1 / 60;
  for (let t = 0; t < 8; t += dt) {
    const k = Math.min(1, t * 1.4 / Math.hypot(b.x - a.x, b.z - a.z)), x = a.x + (b.x - a.x) * k, z = a.z, s = town.surfaceY(x, z);
    y = f.step('p', s, dt); worst = Math.max(worst, s - y);
    assert.ok(y >= s - GROUND.maxLagM - 1e-9, `feet are never more than ${GROUND.maxLagM} m under the surface`);
  }
  assert.ok(Math.abs(y - curb) < 1e-3, `ends at curb height (${y})`);
  assert.ok(worst > 0, 'eased: not a jump');
});

test('nobody\'s feet are below the surface along the scripted day\'s routes', () => {
  for (const [a, b] of LEGS) {
    const r = town.route(a, b), f = createGroundFollower(); let walked = 0, i = 0;
    for (let t = 0; t < 400 && i < r.pts.length - 1; t += 1 / 30) {
      walked += 1.4 / 30; // metres along
      let d = walked; i = 0;
      while (i < r.pts.length - 1 && d > Math.hypot(r.pts[i + 1].x - r.pts[i].x, r.pts[i + 1].z - r.pts[i].z)) { d -= Math.hypot(r.pts[i + 1].x - r.pts[i].x, r.pts[i + 1].z - r.pts[i].z); i++; }
      if (i >= r.pts.length - 1) break;
      const p = r.pts[i], q = r.pts[i + 1], L = Math.hypot(q.x - p.x, q.z - p.z) || 1, x = p.x + (q.x - p.x) * d / L, z = p.z + (q.z - p.z) * d / L;
      const s = town.surfaceY(x, z), y = f.step('p', s, 1 / 30);
      assert.ok(y >= s - GROUND.maxLagM - 1e-9, `${a} -> ${b}: feet ${y} under surface ${s} at (${x.toFixed(1)}, ${z.toFixed(1)})`);
    }
  }
});

test('the follower starts a new id on the surface and forgets', () => {
  const f = createGroundFollower(); assert.equal(f.step('a', 0.15, 0.016), 0.15, 'no rise from zero when first seen'); f.forget('a'); assert.equal(f.size, 0);
});

import { test } from 'node:test';
import assert from 'node:assert';
import { makeTown } from '../src/town/world.js';
import { buildingWalls, fixedWalls, seeThroughStep, SEE_THROUGH } from '../src/render/see_through.js';
import { cameraFor, CONTROLS } from '../src/render/controls.js';

const town = makeTown();
const buildings = town.view.footprints.map((f) => ({ key: f.lot, rect: f.rect }));
const fade = buildingWalls(buildings);

/** Does the segment a->b pass through the box rect x [0, h] (slab test)? Independent of wall_cam's capsule. */
function blocks(a, b, rect, h = SEE_THROUGH.defaultH) {
  let t0 = 0, t1 = 1;
  for (const [p, d, lo, hi] of [[a.x, b.x - a.x, rect[0], rect[2]], [a.y, b.y - a.y, 0, h], [a.z, b.z - a.z, rect[1], rect[3]]]) {
    if (Math.abs(d) < 1e-9) { if (p < lo || p > hi) return false; continue; }
    let u = (lo - p) / d, v = (hi - p) / d; if (u > v) [u, v] = [v, u];
    t0 = Math.max(t0, u); t1 = Math.min(t1, v); if (t0 > t1) return false;
  }
  return true;
}

/** Orbit the camera a full turn around a hero at spot (3 s a turn at 30 fps); every building in the line of sight must be fading. */
function orbit(spot, mode) {
  let st = null, faded = 0, seenSolid = false;
  const dt = 1 / 30, frames = 90, head = { x: spot.x, y: SEE_THROUGH.headY, z: spot.z };
  for (let i = 0; i <= frames; i++) {
    const yaw = (i / frames) * Math.PI * 2, want = cameraFor(spot, yaw, mode, CONTROLS.cams).eye;
    const r = seeThroughStep(st, fade, [], want, head, dt); st = r.st;
    assert.deepEqual([r.pos.x, r.pos.z], [want.x, want.z], 'no building pulls the camera in: it can turn to any angle');
    for (const b of buildings) {
      const v = r.values[b.key];
      if (blocks(r.pos, head, b.rect)) { assert.ok(v < 1, `${mode} yaw ${Math.round((yaw * 180) / Math.PI)}°: ${b.key} hides the hero (opacity ${v})`); faded++; }
      else if (v === 1) seenSolid = true;
    }
  }
  assert.ok(seenSolid, 'buildings not in the way stay solid');
  return faded;
}

test('orbiting next to City Hall, the hero is never hidden: buildings in the way fade, the rest stay solid', () => {
  const d = town.door('cityhall'), spot = { x: d.stand.x, z: d.stand.z };
  let n = 0; for (const mode of ['shoulder', 'raised']) n += orbit(spot, mode);
  assert.ok(n > 0, 'City Hall is in the way for part of the turn');
});

test('orbiting in a narrow street, the hero is never hidden', () => {
  // the middle of the narrowest road that runs between buildings on both sides (the engine town's roads are all one width,
  // and the gate avenue has open ground beside it, so take the first one that has such a stretch)
  const side = (x, z) => buildings.some((b) => x >= b.rect[0] && x <= b.rect[2] && z >= b.rect[1] && z <= b.rect[3]);
  let spot = null;
  for (const road of [...town.view.roads].sort((a, b) => Math.min(a[2] - a[0], a[3] - a[1]) - Math.min(b[2] - b[0], b[3] - b[1]))) {
    const alongZ = road[3] - road[1] > road[2] - road[0], cx = (road[0] + road[2]) / 2, cz = (road[1] + road[3]) / 2;
    for (let t = 0.1; t < 0.9 && !spot; t += 0.01) {
      const p = alongZ ? { x: cx, z: road[1] + (road[3] - road[1]) * t } : { x: road[0] + (road[2] - road[0]) * t, z: cz };
      const off = 8; if (alongZ ? side(p.x - off, p.z) && side(p.x + off, p.z) : side(p.x, p.z - off) && side(p.x, p.z + off)) spot = p;
    }
    if (spot) break;
  }
  assert.ok(spot, 'found a stretch with buildings on both sides');
  let n = 0; for (const mode of ['shoulder', 'raised']) n += orbit(spot, mode);
  assert.ok(n > 0, 'buildings are in the way for part of the turn');
});

test('walls that cannot fade pull the camera in to the hero\'s side', () => {
  const wall = fixedWalls([{ a: { x: -5, z: 3 }, b: { x: 5, z: 3 }, height: 4 }]);
  const head = { x: 0, y: 1.5, z: 0 }, cam = { x: 0, y: 3, z: 8 };
  const r = seeThroughStep(null, [], wall, cam, head, 1 / 30);
  assert.ok(r.pos.z < 3 && r.pos.z > 0, `pulled in before the wall (z ${r.pos.z})`);
});

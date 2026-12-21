import { test } from 'node:test';
import assert from 'node:assert';
import { shapeStick, stickToWorld, cameraFor, labelOf, CONTROLS } from '../src/render/controls.js';
import { introAt, INTRO } from '../src/render/intro.js';

const near = (a, b, e = 1e-9) => Math.abs(a - b) < e;

test('stick: dead zone, full push saturates at 1', () => {
  assert.equal(shapeStick(2, 2).m, 0);
  const v = shapeStick(0, -CONTROLS.stick.radius * 3);
  assert.ok(near(v.m, 1) && near(v.y, -1) && near(v.x, 0));
});

test('stick up moves away from the camera, right moves to its right', () => {
  for (const yaw of [0, Math.PI / 2, Math.PI, 2]) {
    const cam = cameraFor({ x: 0, z: 0 }, yaw, 'shoulder', { shoulder: { ...CONTROLS.cams.shoulder, side: 0 } });
    const away = { x: -cam.eye.x, z: -cam.eye.z }, d = stickToWorld({ x: 0, y: -1 }, yaw);
    assert.ok(d.dx * away.x + d.dz * away.z > 0, `forward at yaw ${yaw}`);
    const r = stickToWorld({ x: 1, y: 0 }, yaw); assert.ok(near(r.dx * d.dx + r.dz * d.dz, 0), 'right is perpendicular');
  }
});

test('raised camera is higher and further back than the shoulder camera', () => {
  const a = cameraFor({ x: 0, z: 0 }, 0, 'shoulder'), b = cameraFor({ x: 0, z: 0 }, 0, 'raised');
  assert.ok(b.eye.y > a.eye.y && b.eye.z > a.eye.z);
});

test('context button labels come from nearby() entries', () => {
  assert.equal(labelOf({ type: 'knockout' }), 'Knock out');
  assert.equal(labelOf({ type: 'take_outfit', label: 'Take uniform' }), 'Take uniform');
});

test('intro climbs over the retaining wall and ends where the sim\'s player stands', () => {
  const wall = { a: { x: 34, z: 74 }, b: { x: 48, z: 74 }, height: 1.9, thick: 0.7 }, start = { x: 41, z: 76 };
  const mid = introAt((INTRO.climbAt + INTRO.overAt) / 2, wall, start);
  assert.equal(mid.anim, 'climb'); assert.ok(mid.y > wall.height * 0.9);
  assert.ok(introAt(0, wall, start).z < wall.a.z, 'starts on the far side');
  const end = introAt(INTRO.seconds + 1, wall, start); assert.deepEqual([end.x, end.z, end.y], [41, 76, 0]);
});

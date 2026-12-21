import { test } from 'node:test';
import assert from 'node:assert';
import { nextCam, shapeStick, stickToWorld, cameraFor, labelOf, actionOf, CONTROLS } from '../src/render/controls.js';
import { introAt, INTRO } from '../src/render/intro.js';
import { wallClimb, MOVES } from '../vendor/3d_engine/moves.js';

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

test('intro walks to the wall, plays the engine wall climb, comes down the far side and ends where the sim\'s player stands', () => {
  const wall = { a: { x: 34, z: 74 }, b: { x: 48, z: 74 }, height: 1.9, top: 2.08, thick: 0.7 }, start = { x: 41, z: 76 };
  const c = wallClimb(wall.top), K = MOVES.climb;
  assert.ok(c, 'the engine has a climb for the retaining wall');
  assert.equal(INTRO.seconds, INTRO.walkSeconds + K.duration + INTRO.descendSeconds);
  assert.ok(introAt(0, wall, start).z < wall.a.z, 'starts on the far side');
  assert.equal(introAt(0.1, wall, start).anim, 'walk');
  const mid = introAt(INTRO.walkSeconds + K.duration / 2, wall, start);
  assert.equal(mid.anim, 'climb'); assert.equal(mid.action, c.action, 'the engine\'s climb clip');
  assert.equal(mid.y, 0, 'the clip carries the body; the root stays at the wall\'s foot');
  assert.ok(Math.abs(mid.z - (wall.a.z - wall.thick / 2 - K.face)) < 1e-9, 'at the foot, the face K.face ahead');
  const top = introAt(INTRO.walkSeconds + K.duration + 0.01, wall, start);
  assert.equal(top.anim, 'walk'); assert.ok(Math.abs(top.y - c.up) < 0.05, 'moved up onto the wall after the clip');
  assert.ok(top.z > wall.a.z - wall.thick / 2, 'over the face');
  const end = introAt(INTRO.seconds + 1, wall, start); assert.deepEqual([end.x, end.z, end.y], [41, 76, 0]);
  assert.equal(introAt(INTRO.seconds - 0.01, wall, start).y, 0, 'on the ground before control');
  const south = introAt(INTRO.walkSeconds + 0.5, wall, { x: 41, z: 72 }); assert.equal(south.heading, Math.PI, 'mirrored when the start is on the other side');
});

test('a nearby() entry becomes the act() call with only its own target fields', () => {
  assert.deepEqual(actionOf({ type: 'hide_body', stashId: 'crate_plaza', label: 'Hide' }), { type: 'hide_body', stashId: 'crate_plaza' });
  assert.deepEqual(actionOf({ type: 'enter', room: 'kitchen', label: 'Go in' }), { type: 'enter', room: 'kitchen' });
});

test('drawn people: only those in the player\'s room (or outdoors with them); a carried body trails the player', async () => {
  const { visiblePeople } = await import('../src/render/view_state.js');
  const s = { player: { x: 0, z: 0, heading: 0, room: null, carrying: 'b' }, people: [
    { id: 'a', x: 5, z: 5, room: null }, { id: 'k', x: 1, z: 1, room: 'kitchen' }, { id: 'g', x: 0, z: 0, room: null, boarded: true }, { id: 'b', x: 9, z: 9, room: null }] };
  const v = visiblePeople(s);
  assert.deepEqual(v.map((p) => p.id), ['a', 'b']);
  assert.ok(Math.hypot(v[1].x, v[1].z) < 1.5);
  assert.deepEqual(visiblePeople({ ...s, player: { ...s.player, room: 'kitchen' } }).map((p) => p.id), ['k']);
});

test('camera rises over or stops short of a free-standing wall it would see from behind, but can look over it from high up', async () => {
  const { clampToWalls } = await import('../src/render/controls.js');
  const wall = [{ a: { x: -5, z: 0 }, b: { x: 5, z: 0 }, height: 1.9 }];
  const low = clampToWalls({ x: 0, y: 1.6, z: 2 }, { x: 0, y: 1.9, z: -2 }, wall, 0.35, 0);
  assert.ok(low.z > 0, 'stays on the player\'s side when it may not rise');
  const lifted = clampToWalls({ x: 0, y: 1.6, z: 2 }, { x: 0, y: 1.9, z: -2 }, wall);
  assert.ok(lifted.z === -2 && lifted.y > 1.9 + 0.3, 'rises over a low wall and keeps its distance');
  const high = clampToWalls({ x: 0, y: 1.6, z: 2 }, { x: 0, y: 8, z: -6 }, wall);
  assert.equal(high.z, -6);
  const beside = clampToWalls({ x: 9, y: 1.6, z: 2 }, { x: 9, y: 1.9, z: -2 }, wall);
  assert.equal(beside.z, -2);
});

test('Cam button cycles Shoulder, Raised, Overhead; overhead is highest', () => {
  assert.deepEqual([nextCam('shoulder'), nextCam('raised'), nextCam('overhead')], ['raised', 'overhead', 'shoulder']);
  const b = cameraFor({ x: 0, z: 0 }, 0, 'raised'), c = cameraFor({ x: 0, z: 0 }, 0, 'overhead');
  assert.ok(c.eye.y > b.eye.y);
});

test('auto camera: eases round behind the hero in about 1.5 s, never snaps, holds still when he runs at it', async () => {
  const { autoYaw, autoCamActive, angleGap, CONTROLS } = await import('../src/render/controls.js');
  const heading = 0.4, behind = heading + Math.PI, dt = 1 / 30;
  let yaw = behind + Math.PI / 3, maxStep = 0; // 60° off
  for (let i = 0; i < 45; i++) { const n = autoYaw(yaw, heading, dt); maxStep = Math.max(maxStep, Math.abs(n - yaw)); yaw = n; }
  assert.ok(Math.abs(angleGap(behind, yaw)) < (3 * Math.PI) / 180, `settled within 3° after 1.5 s (gap ${angleGap(behind, yaw)})`);
  assert.ok(maxStep < 0.12, `no snapping: biggest step ${maxStep} rad a frame`);
  // the hero running straight at the camera: no swing round
  assert.equal(autoYaw(heading, heading, dt), heading);
  // takes the short way round
  assert.ok(autoYaw(behind + 0.5, heading, dt) < behind + 0.5 && autoYaw(behind - 0.5, heading, dt) > behind - 0.5);
  // only while moving, and only once a manual turn is holdS old
  const hold = CONTROLS.auto.holdS * 1000;
  assert.equal(autoCamActive(true, true, 10000, 10000 - hold - 1), true);
  assert.equal(autoCamActive(true, true, 10000, 10000 - hold + 500), false, 'a manual turn holds it off');
  assert.equal(autoCamActive(true, false, 10000, -Infinity), false, 'standing still');
  assert.equal(autoCamActive(false, true, 10000, -Infinity), false, 'switched off');
  assert.equal(CONTROLS.auto.on, true, 'on by default');
});

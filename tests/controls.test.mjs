import { test } from 'node:test';
import assert from 'node:assert';
import { nextCam, shapeStick, stickToWorld, cameraFor, labelOf, actionOf, CONTROLS } from '../src/render/controls.js';
import { introAt, INTRO } from '../src/render/intro.js';
import { wallClimb, MOVES } from '../vendor/3d_engine/moves.js';
import { SIM } from '../src/sim/config.js';
import { createSim } from '../src/sim/index.js';
import { makeTown } from '../src/town/world.js';
import { buildTown3D, inBreach, TOWN3D } from '../src/render/town3d.js';
import { introYaw, introHeading, introCamYaw } from '../src/render/intro.js';
import { padVisible } from '../src/render/controls.js';

// town3d's signs draw on a canvas; node has none, so give them a no-op one
globalThis.document ??= { createElement: () => ({ getContext: () => ({ fillRect() {}, strokeRect() {}, fillText() {}, measureText: () => ({ width: 10 }) }) }) };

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
  assert.equal(INTRO.seconds, INTRO.walkSeconds + K.duration + INTRO.crossSeconds + INTRO.dropSeconds + INTRO.settleSeconds);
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

// J's UAT 2026-12-21: the hero dropped in and was flung across the map (the opening climbed the old mid-town wall, then slid to the entry)
const sprint = SIM.gaits.find((g) => g.name === 'sprint').speed;
function openingAtEntry() {
  const town = makeTown(), sim = createSim({ seed: 1, town }), entry = sim.state.entry;
  const t3 = buildTown3D(town, TOWN3D, { entry });
  return { entry, start: sim.state.player, wall: t3.info.breach, t3 };
}

test('the opening climbs the perimeter wall at state.entry and ends there', () => {
  const { entry, start, wall } = openingAtEntry();
  assert.ok(wall, 'the wall has a climb spot at the entry');
  assert.ok(wallClimb(wall.top), `the engine has a climb for the ${wall.top} m climb spot`);
  assert.ok(near(wall.thick, TOWN3D.perimeter.thick));
  const mid = { x: (wall.a.x + wall.b.x) / 2, z: (wall.a.z + wall.b.z) / 2 };
  assert.ok(Math.hypot(mid.x - entry.x, mid.z - entry.z) < TOWN3D.perimeter.breach.width, 'the climb spot is at the entry');
  const first = introAt(0, wall, start), end = introAt(INTRO.seconds + 1, wall, start);
  assert.deepEqual([end.x, end.z, end.y], [start.x, start.z, 0]);
  assert.ok(near(start.x, entry.x) && near(start.z, entry.z), 'the player stands on state.entry');
  const side = (p) => (p.x - wall.a.x) * (wall.b.z - wall.a.z) - (p.z - wall.a.z) * (wall.b.x - wall.a.x);
  assert.ok(side(first) * side(start) < 0, 'he starts outside the wall, on the other side from the entry');
  assert.ok(near(introHeading(wall, start), end.heading) && near(introYaw(wall, start), end.heading + Math.PI));
});

test('the drawn hero never moves faster than a sprint during the opening', () => {
  const { start, wall } = openingAtEntry(), c = wallClimb(wall.top), dt = 1 / 60;
  let prev = introAt(0, wall, start), worst = 0, jumps = 0;
  for (let t = dt; t <= INTRO.seconds + 0.5; t += dt) {
    const p = introAt(t, wall, start), d = Math.hypot(p.x - prev.x, p.z - prev.z, p.y - prev.y);
    if (prev.anim === 'climb' && p.anim === 'walk') { // the engine's clip carries the body up and over; the root then moves by the climb's own { forward, up }
      jumps++; assert.ok(near(Math.hypot(p.x - prev.x, p.z - prev.z), c.forward, 0.05) && near(p.y - prev.y, c.up, 0.05), 'the root moves exactly by the clip\'s own displacement');
    } else worst = Math.max(worst, d / dt);
    prev = p;
  }
  assert.equal(jumps, 1);
  assert.ok(worst <= sprint, `fastest drawn move ${worst.toFixed(2)} m/s, sprint is ${sprint}`);
});

test('the climb spot is a low stretch of the wall, with no barbed wire over it', () => {
  const { entry, wall, t3 } = openingAtEntry();
  assert.ok(wall.height < TOWN3D.perimeter.height && near(wall.thick, TOWN3D.perimeter.thick));
  assert.ok(near(Math.hypot(wall.b.x - wall.a.x, wall.b.z - wall.a.z), TOWN3D.perimeter.breach.width));
  assert.ok(inBreach(wall, { x: wall.a.x, z: (wall.a.z + wall.b.z) / 2 }) && !inBreach(wall, { x: wall.a.x, z: wall.a.z - 10 }));
  assert.ok(t3.info.wall.breach === wall && entry);
});

test('the pad, stick and camera button show from load, even during the opening, and hide only when paused', () => {
  assert.equal(padVisible(true, false), true, 'ready and not paused (the opening is still playing)');
  assert.equal(padVisible(true, true), false);
  assert.equal(padVisible(false, false), false, 'behind the loading screen');
});

test('the opening camera starts behind him for the climb and eases to the normal start view with no snap', () => {
  const { start, wall } = openingAtEntry(), turn = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
  assert.ok(near(introCamYaw(0, wall, start), introYaw(wall, start)), 'behind him as he walks to the wall');
  assert.ok(near(introCamYaw(INTRO.seconds, wall, start), INTRO.yaw) && near(introCamYaw(INTRO.seconds + 5, wall, start), INTRO.yaw), 'ends on the start view');
  let prev = introCamYaw(0, wall, start), worst = 0;
  for (let t = 1 / 60; t <= INTRO.seconds; t += 1 / 60) { const y = introCamYaw(t, wall, start); worst = Math.max(worst, turn(y, prev) * 60); prev = y; }
  assert.ok(worst < 2, `the camera never turns faster than 2 rad/s (was ${worst.toFixed(2)})`);
});

// E3: the engine's auto camera v2, fed by the game (hero velocity, the town's streets, state.focus)
test('the auto camera follows the street, pulls back with speed, leans to state.focus, and holds off after a manual touch', async () => {
  const { createAutoCam, roadAxes, AUTO_CAM } = await import('../vendor/3d_engine/auto_cam.js');
  const { makeTown } = await import('../src/town/world.js');
  const { createSim } = await import('../src/sim/index.js');
  const town = makeTown(), axes = roadAxes(town.plan), off = town.off;
  assert.ok(axes.segs.length >= 4 && axes.crossings.length >= 4, 'the town has streets and crossroads');
  const seg = axes.segs.find((s) => s.len > 30 && s.ux === 1);
  const hero = { x: seg.x0 + 15, z: seg.z0, vx: 3, vz: 0 }; // walking east along an east-west street
  const run = (cam, focus, secs = 4, h = hero, t0 = 100000) => { let v; for (let i = 0; i < secs * 30; i++) v = cam.step(1 / 30, t0 + (i * 1000) / 30, h, axes, focus); return v; };
  const a = createAutoCam({ yaw: 0 }), v = run(a);
  const along = Math.atan2(1, 0) + Math.PI; // yaw that looks east
  assert.ok(Math.abs(Math.atan2(Math.sin(v.yaw - along), Math.cos(v.yaw - along))) < 0.05, `turned along the street (yaw ${v.yaw.toFixed(2)})`);
  assert.equal(v.mode, 'auto');
  assert.ok(run(createAutoCam({ yaw: 0 }), null, 4, { ...hero, vx: 5.5 }).distanceScale > run(createAutoCam({ yaw: 0 }), null, 4, { ...hero, vx: 1 }).distanceScale, 'pulls back with speed');
  const sim = createSim({ seed: 1 }); let s = sim.state; while (!s.people.some((p) => p.role === 'target' && p.room === 'tribunal_room') && s.clockMin < 5) s = sim.tick(0.5);
  s = sim.teleport('tribunal_room'); // a target in your room: state.focus is a point { x, z } when something wants the eye
  assert.ok(s.focus && Number.isFinite(s.focus.x) && Number.isFinite(s.focus.z), 'the sim gives a focus');
  const f = { x: hero.x + 10, z: hero.z + 8 }, withF = run(createAutoCam({ yaw: 0 }), f), without = run(createAutoCam({ yaw: 0 }), null);
  assert.ok(Math.hypot(withF.look.x - f.x, withF.look.z - f.z) < Math.hypot(without.look.x - f.x, without.look.z - f.z), 'the look point leans toward the focus');
  const m = createAutoCam({ yaw: 0 }); m.touch(100000); assert.equal(m.step(1 / 30, 100500, hero, axes, null).mode, 'manual', 'a manual touch holds auto off');
  assert.ok(m.step(1 / 30, 100000 + AUTO_CAM.idleReturnS * 1000 + 10, hero, axes, null).mode === 'auto', 'and it returns after idleReturnS');
  assert.ok(off > 0);
});

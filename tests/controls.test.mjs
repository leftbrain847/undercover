import { test } from 'node:test';
import assert from 'node:assert';
import { nextCam, shapeStick, stickToWorld, cameraFor, labelOf, actionOf, CONTROLS } from '../src/render/controls.js';
import { introAt, introFade, INTRO } from '../src/render/intro.js';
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

test('the opening has no climb: the hero stands at the sim\'s start, on the ground, facing into town, from the first frame', () => {
  const wall = { a: { x: 34, z: 74 }, b: { x: 48, z: 74 }, height: 1.9, top: 2.08, thick: 0.7 }, start = { x: 41, z: 76 };
  for (const t of [0, 0.3, INTRO.seconds, INTRO.seconds + 5]) {
    const p = introAt(t, wall, start);
    assert.deepEqual([p.x, p.z, p.y, p.anim], [41, 76, 0, 'idle'], `t=${t}: standing at the start, no climb clip`);
    assert.equal(p.action, undefined);
  }
  assert.equal(introAt(0, wall, start).heading, 0, 'faces away from the wall, into town (wall at z 74, start at z 76: +z)');
  assert.equal(introAt(0, wall, { x: 41, z: 72 }).heading, Math.PI, 'mirrored when the start is on the other side');
});

test('the fade-in goes from black to clear over INTRO.seconds, smoothly', () => {
  assert.equal(introFade(0), 1); assert.equal(introFade(INTRO.seconds), 0); assert.equal(introFade(INTRO.seconds + 3), 0);
  let prev = 1; for (let t = 0; t <= INTRO.seconds; t += 0.01) { const f = introFade(t); assert.ok(f <= prev + 1e-12); prev = f; }
  assert.ok(INTRO.seconds <= 1, 'a short fade');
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
  return { entry, start: sim.state.player, wall: t3.info.breach ?? t3.info.retaining, t3 }; // as main.js picks the wall it faces from
}

test('the opening starts where the sim puts the hero: on state.entry, inside the wall, on walkable ground', () => {
  const { entry, start, wall } = openingAtEntry(), town = makeTown();
  assert.ok(near(start.x, entry.x) && near(start.z, entry.z), 'the player stands on state.entry');
  assert.ok(town.walkable(start.x, start.z), 'walkable ground');
  const first = introAt(0, wall, start), end = introAt(INTRO.seconds + 1, wall, start);
  assert.deepEqual([first.x, first.z, first.y], [start.x, start.z, 0]); assert.deepEqual([end.x, end.z, end.y], [start.x, start.z, 0]);
  assert.ok(near(introHeading(wall, start), end.heading) && near(introYaw(wall, start), end.heading + Math.PI));
  const P = town.perimeter; assert.ok(start.x > P.x0 && start.x < P.x1 && start.z > P.z0 && start.z < P.z1, 'inside the wall');
});

test('the climb spot is a low stretch of the wall, with no barbed wire over it', () => {
  // the climb spot is built where the town's second perimeter gate is nearest the entry; the entry sits where the walk grid puts it
  // (moved when the empty ground became walkable), so ask for the spot with an entry at the gate, as the original start was
  const town = makeTown(), g = town.spec.walls.find((w) => w.kind === 'perimeter').gates.find((q) => q.at[0] === 39), P = town.perimeter;
  const entry = { x: P.x1 - 1.8, z: (g.at[1] + 0.5) * town.U - town.off };
  const t3 = buildTown3D(town, TOWN3D, { entry }), wall = t3.info.breach;
  assert.ok(wall, 'a climb spot at the second gate');
  assert.ok(wall.height < TOWN3D.perimeter.height && near(wall.thick, TOWN3D.perimeter.thick));
  assert.ok(near(Math.hypot(wall.b.x - wall.a.x, wall.b.z - wall.a.z), TOWN3D.perimeter.breach.width));
  assert.ok(inBreach(wall, { x: wall.a.x, z: (wall.a.z + wall.b.z) / 2 }) && !inBreach(wall, { x: wall.a.x, z: wall.a.z - 10 }));
  assert.ok(t3.info.wall.breach === wall);
});

test('the pad, stick and camera button show from load, even during the opening, and hide only when paused', () => {
  assert.equal(padVisible(true, false), true, 'ready and not paused (the opening is still playing)');
  assert.equal(padVisible(true, true), false);
  assert.equal(padVisible(false, false), false, 'behind the loading screen');
});

test('the opening camera is the normal start view from the first frame: no turn, no snap', () => {
  const { start, wall } = openingAtEntry();
  for (const t of [0, 0.4, INTRO.seconds, INTRO.seconds + 5]) assert.ok(near(introCamYaw(t, wall, start), INTRO.yaw), `t=${t}`);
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

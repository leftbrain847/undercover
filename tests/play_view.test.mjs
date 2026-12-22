// What 0.0.07 draws, without a browser: rooms stand in their buildings and points come back out the same, the camera under a ceiling sees a
// ceiling and one past a wall has that wall cut away, people sharing a spot are drawn apart, a tap on the view is a shot and a drag looks
// round and up, the courtyard's plan sits on real doors and posts, the end report remembers challenges, and the stick starts on the left.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import DAY from '../data/day.json' with { type: 'json' };
import { buildRooms, innerDoors, ROOMS } from '../src/render/rooms.js';
import { spreadOut, sceneOf, SPREAD } from '../src/render/view_state.js';
import { createTouchRouter, TAP, placesNow } from '../src/render/touch_route.js';
import { courtyardPlan, COURTYARD } from '../src/render/courtyard.js';
import { readDone, mergeDone, startsFor, startChoice, REPORT } from '../src/render/report.js';
import { leftSpots } from '../src/render/hud.js';
import { CONTROLS, cameraFor } from '../src/render/controls.js';
import { START_SIDE } from '../src/render/flick_pad.js';
import { CHALLENGES } from '../src/sim/challenges.js';
import { makeTown } from '../src/town/world.js';

const rooms = buildRooms();

test('a room stands with its door on its building\'s door, and places go in and out of it unchanged', () => {
  rooms.placeAt('kitchen', { x: 80, z: 110, heading: Math.PI / 2 }, 0.3); const inDoor = rooms.toWorld('kitchen', { x: 0, z: ROOMS.rooms.kitchen.size[1] / 2 });
  assert.ok(Math.hypot(inDoor.x - 80, inDoor.z - 110) < 0.1); const p = rooms.toRoom('kitchen', rooms.toWorld('kitchen', { x: 1, z: -2 })); assert.ok(Math.hypot(p.x - 1, p.z + 2) < 1e-9); assert.equal(rooms.frame('kitchen').y, 0.3);
  const seat = rooms.seat('kitchen', [{ id: 'cook_1', role: 'staff', outfit: 'chef', room: 'kitchen', alive: true, conscious: true }])[0]; assert.ok(Math.hypot(seat.x - 80, seat.z - 110) < 9 && seat.y === 0.3);
});
test('the ceiling shows only from under it; a wall the camera is behind is cut away; the dressing goes with a faded wall', () => {
  const g = rooms.groups.dining, at = (x, y, z) => ({ ...rooms.toWorld('dining', { x, z }), y: y + (rooms.frame('dining').y ?? 0) }), clip = () => g.getObjectByName('floor').material.clippingPlanes, half = ROOMS.rooms.dining.size[1] / 2;
  rooms.view('dining', at(0, 2.4, 0)); assert.equal(g.getObjectByName('ceiling').visible, true); assert.ok(clip().every((p) => p.constant > 1e5), 'inside: nothing cut');
  rooms.view('dining', at(0, 6, 0)); assert.equal(g.getObjectByName('ceiling').visible, false);
  rooms.view('dining', at(0, 2.4, half + 1)); const kept = at(0, 1, 0), gone = at(0, 1, half); const d = (p) => Math.min(...clip().map((c) => c.normal.x * p.x + c.normal.y * p.y + c.normal.z * p.z + c.constant)); assert.ok(d(kept) > 0 && d(gone) < 0, 'the near wall is cut, the room is kept');
  const w = g.getObjectByName('wall_back'); w.material.transparent = true; w.material.opacity = 0.2; rooms.view('dining', at(0, 2.4, 0)); assert.equal(g.getObjectByName('dressing_back').visible, false); w.material.opacity = 1; rooms.view('dining', at(0, 2.4, 0)); assert.equal(g.getObjectByName('dressing_back').visible, true);
});
test('people on one spot are drawn apart; the fallen stay where they fell', () => {
  const out = spreadOut([0, 1, 2].map((i) => ({ id: i, x: 5, z: 5, heading: 0, alive: true, conscious: true }))); for (const a of out) for (const b of out) if (a !== b) assert.ok(Math.hypot(a.x - b.x, a.z - b.z) >= SPREAD.gap);
  const down = spreadOut([{ id: 'a', x: 1, z: 1 }, { id: 'b', x: 1, z: 1, alive: false }]); assert.deepEqual([down[1].x, down[1].z], [1, 1]);
});
test('the view: a tap is a tap, a drag is not, and a drag turns and tilts', () => {
  const seen = [], R = createTouchRouter({ places: () => placesNow(430, 932, 'stickLeft'), screen: () => ({ w: 430, h: 932 }), hooks: { viewTap: (x, y) => seen.push(['tap', x, y]), viewTurn: (d) => seen.push(['turn', d]), viewTilt: (d) => seen.push(['tilt', d]) } });
  R.down(1, 215, 300, 0); R.up(1, 215, 300, 90); assert.deepEqual(seen, [['tap', 215, 300]]); seen.length = 0;
  R.down(2, 215, 300, 0); R.move(2, 245, 280, 50); R.up(2, 245, 280, 90); assert.deepEqual(seen, [['turn', 30], ['tilt', -20]]); seen.length = 0; R.down(3, 215, 300, 0); R.up(3, 215, 300, TAP.ms + 50); assert.deepEqual(seen, [], 'a long press is not a shot');
});
test('indoors there is a camera for every outdoor one, and the closest is under the ceiling', () => {
  for (const m of CONTROLS.camOrder) assert.ok(CONTROLS.cams[`in_${m}`], m); const c = cameraFor({ x: 0, z: 0, y: 0, heading: 0 }, 0, 'in_shoulder'); assert.ok(c.eye.y < ROOMS.height);
});
test('the courtyard: posters and drapes on real doors, strings between real posts, the solid pieces are town objects', () => {
  const town = makeTown(), doors = ['cityhall', 'precinct', 'hill', 'bank'].map((key, i) => ({ key, x: i * 10, z: 0, heading: 0 })), plan = courtyardPlan(doors, town.objects, () => 0);
  assert.equal(plan.strings.length, COURTYARD.strings.length); assert.equal(plan.drapes.length, 6); assert.ok(plan.posters.length >= 3); assert.equal(plan.cannons.length, 1); assert.ok(plan.bags.length > 4);
  for (const k of ['salute_cannon', 'firing_wall', 'pole_1', 'ammo_1']) assert.ok(town.objects.find((o) => o.id === k)?.solid, k); const c = town.objects.find((o) => o.id === 'salute_cannon'), s = town.where('cannon'); assert.ok(Math.hypot(c.x - s.x, c.z - s.z) < DAY.accidents.find((a) => a.id === 'cannon').reach, 'you can reach the cannon from its spot');
});
test('challenges are remembered on this phone, open other ways in, and bad storage reads as none', () => {
  const m = new Map(), S = { getItem: (k) => m.get(k) ?? null }; assert.equal(readDone(S).size, 0); m.set(REPORT.key, '{oops'); assert.equal(readDone(S).size, 0); const r = mergeDone(new Set(['silent']), [{ id: 'silent', done: true }, { id: 'accident', done: true }, { id: 'early', done: false }]); assert.deepEqual([[...r.done], r.fresh], [['silent', 'accident'], ['accident']]);
  const locked = DAY.starts.find((s) => s.need > 0); m.set(REPORT.startKey, locked.id); m.set(REPORT.key, '[]'); assert.equal(startChoice(S), null, 'still locked'); m.set(REPORT.key, JSON.stringify(CHALLENGES.map((c) => c.id))); assert.equal(startChoice(S), locked.id); assert.ok(startsFor(new Set()).some((s) => s.open));
});
test('the stick starts on the left, and the messages keep clear of whatever is on the left', () => {
  assert.equal(START_SIDE, 'stickLeft'); const L = leftSpots(430, 932, 'stickLeft'), R = leftSpots(430, 932, 'stickRight'); assert.ok(L.pad.x < 215 && R.pad.x < 215);
});
test('every passage has a door drawn on the wall beside it', () => {
  assert.deepEqual(innerDoors('kitchen').map((q) => q.wall), ['right']); assert.deepEqual(innerDoors('dining').map((q) => q.wall), ['left', 'right', 'front']); assert.deepEqual(innerDoors('jail'), []);
});
test('nothing hangs across a window', () => {
  for (const [k, r] of Object.entries(rooms.rooms)) for (const p of [...(ROOMS.rooms[k].dress.pictures ?? []), ...(ROOMS.rooms[k].dress.sconces ?? []).map((q) => ({ ...q, w: 0.15 })), ...innerDoors(k).map((q) => ({ ...q, w: 1.1 }))]) for (const w of r.windows) assert.ok(w.wall !== p.wall || Math.abs(w.u - p.u) >= (w.w + (p.w ?? 0.8)) / 2, `${k}: ${p.kind ?? 'light or door'} on the ${p.wall} wall at ${p.u}`);
});
test('on the balcony people stand along the rail, not in the wall, whichever way the house faces', () => {
  for (const heading of [0, -Math.PI / 2, Math.PI]) { const b = { x: 5, z: 6, y: 5, heading }, me = sceneOf({ player: { x: 0, z: 0, room: 'balcony' }, people: [] }, b, rooms).me, out = (me.x - 5) * Math.sin(heading) + (me.z - 6) * Math.cos(heading); assert.ok(Math.abs(out) < 1e-9 && Math.hypot(me.x - 5, me.z - 6) > 1, `${heading}`); }
});
test('a tap that misses the stick is not a shot', () => {
  let shots = 0; const R = createTouchRouter({ places: () => placesNow(430, 932, 'stickLeft'), screen: () => ({ w: 430, h: 932 }), hooks: { viewTap: () => shots++ } }), k = placesNow(430, 932, 'stickLeft').stick; R.down(1, k.x + 66, k.y, 0); R.up(1, k.x + 66, k.y, 80); assert.equal(shots, 0); R.down(2, k.x + 66, k.y - 200, 0); R.up(2, k.x + 66, k.y - 200, 80); assert.equal(shots, 1);
});

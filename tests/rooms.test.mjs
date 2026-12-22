import { test } from 'node:test';
import assert from 'node:assert';
import TOWN from '../data/town.json' with { type: 'json' };
import DAY from '../data/day.json' with { type: 'json' };
import { ROOMS, interiorOf, buildRooms, makeRoom, stations, originOf } from '../src/render/rooms.js';
import { sceneOf } from '../src/render/view_state.js';

const rooms = buildRooms();

test('the eight rooms cover the sim rooms asked for; the balcony stays outdoors', () => {
  assert.deepEqual(Object.keys(ROOMS.rooms).sort(), ['barracks', 'cards', 'dining', 'jail', 'kitchen', 'quarters', 'telegraph', 'tribunal']);
  for (const r of ['tribunal_room', 'holding_cell', 'jail_office', 'dining_room', 'kitchen', 'telegraph_office', 'barracks', 'card_room', 'general_quarters']) { assert.ok(TOWN.rooms[r], r); assert.ok(interiorOf(r), r); }
  assert.equal(interiorOf('balcony'), null);
  assert.equal(interiorOf(null), null);
});

test('every room is an engine room with its hiding place, door gap and walk grid', () => {
  for (const k of Object.keys(ROOMS.rooms)) {
    const { room } = makeRoom(k);
    assert.ok(room.spots.some((s) => s.verb === 'hide'), `${k}: a hiding place`);
    assert.ok(room.walk.grid && room.walk.door, `${k}: a walk grid and a door`);
  }
});

test('seating: roles get their stations, the prisoner stays in the cell, nobody lands outside the room', () => {
  const ppl = DAY.people.filter((p) => ['jail_office', 'holding_cell'].includes(p.start)).map((p) => ({ ...p, room: p.start, alive: true, conscious: true, anim: 'idle' }));
  const out = rooms.seat('jail', ppl), o = originOf('jail'), [w, d] = ROOMS.rooms.jail.size;
  assert.equal(out.length, ppl.length);
  for (const p of out) assert.ok(Math.abs(p.x - o.x) <= w / 2 && Math.abs(p.z - o.z) <= d / 2, p.id);
  const spots = rooms.rooms.jail.spots, warden = spots.find((s) => s.name === 'warden');
  const jailer = out.find((p) => p.role === 'jailer'); assert.ok(Math.hypot(jailer.x - o.x - warden.x, jailer.z - o.z - warden.z) < 1e-6, 'the jailer at the warden station');
  const pr = out.find((p) => p.role === 'prisoner'); assert.ok(/^cell_/.test(spots.find((s) => Math.hypot(s.x - (pr.x - o.x), s.z - (pr.z - o.z)) < 1e-6)?.name ?? ''), 'prisoner in a cell');
  assert.equal(new Set(out.map((p) => `${p.x.toFixed(2)},${p.z.toFixed(2)}`)).size, out.length, 'one person per place');
  const down = rooms.seat('kitchen', [{ id: 'c', role: 'staff', outfit: 'chef', alive: false, conscious: false, anim: 'idle' }]); assert.equal(down[0].anim, 'down');
});

test('kitchen and dining staff stand at their own stations by outfit', () => {
  const kitchen = DAY.people.filter((p) => p.start === 'kitchen').map((p) => ({ ...p, room: 'kitchen', alive: true, conscious: true }));
  const out = rooms.seat('kitchen', kitchen), o = originOf('kitchen'), spots = rooms.rooms.kitchen.spots;
  const at = (id) => { const p = out.find((q) => q.id === id); return spots.find((s) => Math.hypot(s.x - (p.x - o.x), s.z - (p.z - o.z)) < 1e-6)?.name; };
  assert.equal(at('cook_1'), 'cook'); assert.equal(at('cook_2'), 'counter'); assert.equal(at('waiter_1'), 'sink');
  const more = stations('dining', [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((i) => ({ id: `x${i}`, role: 'guard', alive: true, conscious: true })), rooms.rooms.dining.spots, rooms.rooms.dining.walk);
  assert.equal(more.length, 10, 'more people than stations still all get a place');
});

test('scene: inside, only that room\'s people; outside, people on the balcony are drawn up there', () => {
  const people = [{ id: 'g', role: 'target', room: 'balcony' }, { id: 'c', role: 'staff', outfit: 'chef', room: 'kitchen' }, { id: 'o', role: 'guard', room: null, x: 1, z: 1 }];
  const bal = { x: 70, z: 113, y: 4.4, heading: Math.PI };
  const out = sceneOf({ player: { x: 0, z: 0, room: null }, people }, bal, rooms);
  assert.equal(out.interior, null);
  assert.deepEqual(out.people.map((p) => p.id).sort(), ['g', 'o']);
  assert.equal(out.people.find((p) => p.id === 'g').y, 4.4);
  const inK = sceneOf({ player: { x: 0, z: 0, room: 'kitchen' }, people }, bal, rooms);
  assert.equal(inK.interior, 'kitchen'); assert.deepEqual(inK.people.map((p) => p.id), ['c']);
  assert.equal(sceneOf({ player: { x: 0, z: 0, room: 'balcony' }, people }, bal, rooms).me.y, 4.4);
});

test('rooms build hidden, and show one at a time', () => {
  assert.ok(Object.values(rooms.groups).every((g) => !g.visible));
  rooms.show('dining'); assert.deepEqual(Object.entries(rooms.groups).filter(([, g]) => g.visible).map(([k]) => k), ['dining']);
  rooms.show(null); assert.ok(Object.values(rooms.groups).every((g) => !g.visible));
});

test('the room camera is the engine fit: whole room on screen, portrait and landscape, walls fade on their own', () => {
  for (const k of Object.keys(ROOMS.rooms)) for (const aspect of [430 / 932, 932 / 430]) {
    const c = rooms.camera(k, aspect);
    assert.ok(c.fill.x <= 1 && c.fill.y <= 1, `${k} ${aspect.toFixed(2)}: fits the screen`);
    assert.ok(Math.max(c.fill.x, c.fill.y) > 0.7, `${k} ${aspect.toFixed(2)}: fills the limiting side`);
  }
  assert.equal(Object.keys(rooms.groups.tribunal.userData.walls).length, 4);
  assert.notEqual(rooms.groups.tribunal.userData.walls['tribunal:back'].material, rooms.groups.tribunal.userData.walls['tribunal:left'].material);
  assert.ok(rooms.walls('tribunal').every((w) => w.id.startsWith('tribunal:') && w.h > 3));
  assert.ok(rooms.groups.kitchen.userData.pan, 'the frying pan is on the counter');
});

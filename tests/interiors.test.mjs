import { test } from 'node:test';
import assert from 'node:assert';
import TOWN from '../data/town.json' with { type: 'json' };
import DAY from '../data/day.json' with { type: 'json' };
import { INTERIORS, interiorOf, seat, buildInteriors, originOf } from '../src/render/interiors.js';
import { sceneOf } from '../src/render/view_state.js';

test('the four interiors cover the sim rooms asked for; the balcony stays outdoors', () => {
  assert.deepEqual(Object.keys(INTERIORS.rooms).sort(), ['dining', 'jail', 'kitchen', 'tribunal']);
  for (const r of ['tribunal_room', 'holding_cell', 'jail_office', 'dining_room', 'kitchen']) { assert.ok(TOWN.rooms[r], r); assert.ok(interiorOf(r), r); }
  assert.equal(interiorOf('balcony'), null);
  assert.equal(interiorOf(null), null);
});

test('seating: roles get their slots, the prisoner stays in the cell, nobody lands outside the room', () => {
  const ppl = DAY.people.filter((p) => ['jail_office', 'holding_cell'].includes(p.start)).map((p) => ({ ...p, room: p.start, alive: true, conscious: true, anim: 'idle' }));
  const out = seat('jail', ppl), o = originOf('jail'), R = INTERIORS.rooms.jail;
  assert.equal(out.length, ppl.length);
  for (const p of out) assert.ok(Math.abs(p.x - o.x) <= R.w / 2 && Math.abs(p.z - o.z) <= R.d / 2, p.id);
  const pr = out.find((p) => p.role === 'prisoner'); assert.ok(pr.x - o.x < -R.w / 2 + 3.3, 'prisoner behind the bars');
  const down = seat('kitchen', [{ id: 'c', role: 'staff', alive: false, conscious: false, anim: 'idle' }]); assert.equal(down[0].anim, 'down');
});

test('scene: inside, only that interior\'s people; outside, people on the balcony are drawn up there', () => {
  const people = [{ id: 'g', role: 'target', room: 'balcony' }, { id: 'c', role: 'staff', room: 'kitchen' }, { id: 'o', role: 'guard', room: null, x: 1, z: 1 }];
  const bal = { x: 70, z: 113, y: 4.4, heading: Math.PI };
  const out = sceneOf({ player: { x: 0, z: 0, room: null }, people }, bal);
  assert.equal(out.interior, null);
  assert.deepEqual(out.people.map((p) => p.id).sort(), ['g', 'o']);
  assert.equal(out.people.find((p) => p.id === 'g').y, 4.4);
  const inK = sceneOf({ player: { x: 0, z: 0, room: 'kitchen' }, people }, bal);
  assert.equal(inK.interior, 'kitchen'); assert.deepEqual(inK.people.map((p) => p.id), ['c']);
  assert.equal(sceneOf({ player: { x: 0, z: 0, room: 'balcony' }, people }, bal).me.y, 4.4);
});

test('interiors build hidden, and show one at a time', () => {
  const I = buildInteriors();
  assert.ok(Object.values(I.groups).every((g) => !g.visible));
  I.show('dining'); assert.deepEqual(Object.entries(I.groups).filter(([, g]) => g.visible).map(([k]) => k), ['dining']);
  I.show(null); assert.ok(Object.values(I.groups).every((g) => !g.visible));
});

test('interior camera backs off on a portrait screen so the whole room fits', () => {
  const I = buildInteriors();
  const wide = I.camera('tribunal', 16 / 9), tall = I.camera('tribunal', 430 / 932);
  const d = (c) => Math.hypot(c.eye.x - c.look.x, c.eye.y - c.look.y, c.eye.z - c.look.z);
  assert.ok(d(tall) > d(wide) * 1.3);
});

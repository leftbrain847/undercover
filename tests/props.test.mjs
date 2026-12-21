import { test } from 'node:test';
import assert from 'node:assert';
import { makeTown } from '../src/town/world.js';
import { townObjects, wireRuns, solidRect, OBJECTS } from '../src/town/objects.js';
import { walkable, seeThroughAt } from '../src/town/town_plan.js';
import { mergedProps, itemModel, itemPickup, PROPS } from '../src/render/props.js';
import { PROPS as ENGINE } from '../vendor/3d_engine/kits/1924/props.js';
import SIM_ITEMS from '../data/day.json' with { type: 'json' };

const town = makeTown(), objs = townObjects(town.data, town.U);

test('the occupied town is made of the engine props: gate checkpoint, sentry boxes, sandbags, a flagpole', () => {
  const kinds = objs.map((o) => o.kind);
  for (const k of ['checkpoint_barrier', 'sentry_box', 'sandbag_wall', 'flagpole', 'stash_crate', 'closet', 'bushes']) assert.ok(kinds.includes(k), k);
  for (const o of objs) assert.ok(ENGINE[o.kind], `${o.id} is an engine prop`);
  assert.equal(objs.filter((o) => o.kind === 'sentry_box').length, 2, 'one box each side of the gate');
});

test('solid props block the walk grid by their own footprint; decoration (bushes aside) and open ground do not', () => {
  const box = objs.find((o) => o.kind === 'sentry_box'), r = solidRect(box);
  assert.ok(box.solid && !walkable(town.plan, box.x, box.z), 'a sentry box is solid');
  assert.ok(walkable(town.plan, r[2] + 1.2, box.z) || walkable(town.plan, r[0] - 1.2, box.z), 'the ground beside it is open');
  const wire = objs.find((o) => o.kind === 'barbed_wire'); assert.equal(wire, undefined, 'wire is not a ground object');
  for (const o of objs.filter((q) => q.solid)) assert.ok(!walkable(town.plan, o.x, o.z), `${o.id} blocks its centre`);
  // the stashes still all have somewhere to stand beside them
  for (const [id, st] of Object.entries(town.data.stashes)) if (st?.at && !id.startsWith('$')) assert.ok(walkable(town.plan, town.where(id).x, town.where(id).z), `${id}: reachable`);
});

test('sight: tall props (sentry box, closet) stop it, low ones (sandbags, crate, barrier arm) do not', () => {
  const at = (k) => objs.find((o) => o.kind === k);
  assert.ok(!seeThroughAt(town.plan, at('sentry_box').x, at('sentry_box').z));
  assert.ok(seeThroughAt(town.plan, at('sandbag_wall').x, at('sandbag_wall').z), 'you see over sandbags');
  assert.ok(seeThroughAt(town.plan, at('checkpoint_barrier').x, at('checkpoint_barrier').z), 'and under the barrier arm');
  assert.ok(OBJECTS.sightH > ENGINE.sandbag_wall.size[1]);
});

test('barbed wire runs along the north wall either side of the gate, none across the gate gap', () => {
  const runs = wireRuns(town.data), gate = town.data.wall.gate, gx = gate.x * town.U, gw = gate.width * town.U;
  assert.ok(runs.length >= 20);
  assert.ok(runs.every((w) => w.y > 4), 'on the wall top');
  assert.ok(runs.every((w) => !(Math.abs(w.z + 3) < 0.1 && Math.abs(w.x - gx) < gw / 2)), 'the gate stays open');
});

test('props are merged by material: all of them are a handful of meshes, not hundreds', () => {
  const g = mergedProps([...objs, ...wireRuns(town.data).map((w) => ({ kind: 'barbed_wire', ...w }))]);
  assert.ok(g.children.length > 0 && g.children.length <= 30, `${g.children.length} meshes`);
});

test('every sim item kind has an engine prop, and a pickup carries its marker', () => {
  const kinds = new Set(SIM_ITEMS.items.map((i) => i.kind));
  for (const k of kinds) assert.ok(PROPS.items[k], `item kind ${k}`);
  const p = itemPickup([...kinds][0]); assert.ok(p.userData.marker && p.userData.item);
  assert.ok(itemModel('unknown').userData.prop, 'an unknown kind falls back to the rifle');
});

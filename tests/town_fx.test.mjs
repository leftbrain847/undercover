import { test } from 'node:test';
import assert from 'node:assert';
import * as THREE from 'three';
import { makeTown } from '../src/town/world.js';
import { buildTown3D } from '../src/render/town3d.js';
import { TOWN_FX, chimneySpots, buildChimneys, jailDust } from '../src/render/town_fx.js';
import { ROOMS } from '../src/render/rooms.js';

globalThis.document ??= { createElement: () => ({ getContext: () => ({ fillRect() {}, strokeRect() {}, fillText() {}, measureText: () => ({ width: 10 }) }) }) };
const town = makeTown(), { info } = buildTown3D(town);

test('every chimney sits on a real building, inside its footprint, with its top above the wall height', () => {
  const spots = chimneySpots(info.buildings);
  assert.equal(spots.length, TOWN_FX.chimneys.list.length, 'every listed building exists');
  for (const s of spots) {
    const b = info.buildings.find((q) => q.key === s.building), [x0, z0, x1, z1] = b.rect;
    assert.ok(s.x > x0 && s.x < x1 && s.z > z0 && s.z < z1, `${s.building}: on its roof`);
    assert.ok(s.y > b.h - TOWN_FX.chimneys.stack.sink, `${s.building}: the stack stands above the roof`);
  }
});

test('the chimneys are one stack mesh and one smoke emitter each', () => {
  const { group } = buildChimneys(info.buildings);
  const smokes = group.children.filter((c) => c.isPoints), meshes = group.children.filter((c) => c.isMesh);
  assert.equal(smokes.length, TOWN_FX.chimneys.list.length);
  assert.equal(meshes.length, 1, 'all stacks merged');
});

test('the jail has a dust emitter, and the jail is a room the game draws', () => {
  assert.ok(ROOMS.rooms[TOWN_FX.jailDust.room], 'the room exists');
  const d = jailDust(); assert.ok(d instanceof THREE.Points);
  assert.ok(d.position.y >= 0);
});

import { lanternSpots, buildLanterns } from '../src/render/town_fx.js';

test('every lantern hangs on the wall beside a street door of a building the town has, out of the walk grid\'s way', () => {
  assert.equal(info.doors.length, info.buildings.length, 'every building reports its door');
  const spots = lanternSpots(info.doors);
  assert.equal(spots.length, TOWN_FX.lanterns.list.length);
  for (const s of spots) {
    const d = info.doors.find((q) => q.key === s.building);
    assert.ok(Math.hypot(s.wallX - d.x, s.wallZ - d.z) <= TOWN_FX.lanterns.side + 0.01, `${s.building}: beside its door`);
    assert.equal(s.y, TOWN_FX.lanterns.height, 'above head height: nobody walks into it');
  }
});

test('lanterns burn when lit and go out when the config says so; no point lights', () => {
  const L = buildLanterns(info.doors);
  assert.equal(L.flames.length, TOWN_FX.lanterns.list.length);
  assert.ok(L.flames.every((f) => f.userData.flame.on === 1 && !f.userData.flame.light));
  L.setLit(false); assert.ok(L.flames.every((f) => f.userData.flame.on === 0));
});

import { buildFountain } from '../src/render/town_fx.js';
import { solidRect } from '../src/town/objects.js';

test('the plaza fountain is a solid object in the town data: the walk grid goes round it, sight goes over it, the engine draws nothing for it', () => {
  const o = town.objects.find((q) => q.id === TOWN_FX.fountain.id);
  assert.ok(o && o.own && o.solid, 'in the town as a solid object of its own');
  assert.ok(!town.walkable(o.x, o.z), 'the basin blocks the walk grid');
  const r = solidRect(o); assert.ok(town.walkable(r[2] + 1.2, o.z) || town.walkable(r[0] - 1.2, o.z), 'the plaza round it is open');
  assert.ok(town.seesThrough(o.x, o.z), 'low: you see over it');
  const f = buildFountain(town.objects);
  assert.ok(f.group.getObjectByName('liquid_water'), 'water from liquid.js');
});

import { buildLines, ropeY } from '../src/render/town_fx.js';

test('the washing lines hang between solid posts that are town objects; the gate bunting spans the two flag poles', () => {
  for (const L of TOWN_FX.lines.washing.list) for (const id of L.posts) {
    const o = town.objects.find((q) => q.id === id); assert.ok(o && o.own && o.solid, `${id} is a solid town object`);
    assert.ok(!town.walkable(o.x, o.z), `${id} blocks the walk grid`);
  }
  const { group, ropes } = buildLines(town.objects, info.gate);
  assert.equal(ropes.length, TOWN_FX.lines.washing.list.length + 1, 'one rope per line and one over the gate');
  assert.ok(info.gate.towers[1] - info.gate.towers[0] > 8, 'the poles are either side of the gate gap');
  assert.ok(ropeY(2, 6, 0.5) < 2 && ropeY(2, 6, 0) === 2, 'the rope sags in the middle only');
  assert.ok(ropes.every((r) => r.geometry.boundingSphere.radius > 1));
  assert.ok(group.children.some((c) => c.isMesh && c.material.vertexColors), 'posts and washing are one merged mesh');
});

import { pathSlabs, buildPath } from '../src/render/town_fx.js';
import { stoneFootprint } from '../vendor/3d_engine/stepping_stone.js';

test('the garden path leads out from the residence\'s door over open ground, each stone\'s top is exactly its slab', () => {
  const slabs = pathSlabs(info.doors, town.surfaceY), door = info.doors.find((q) => q.key === TOWN_FX.path.building);
  assert.equal(slabs.length, TOWN_FX.path.count);
  let prev = 0; for (const s of slabs) {
    const cx = (s.x0 + s.x1) / 2, cz = (s.z0 + s.z1) / 2, d = Math.hypot(cx - door.x, cz - door.z);
    assert.ok(d > prev, 'each stone is farther from the door'); prev = d;
    assert.ok(town.walkable(cx, cz), 'on walkable ground: the path blocks nothing');
    assert.ok(s.y >= town.surfaceY(cx, cz), 'above the ground');
  }
  const g = buildPath(info.doors, town.surfaceY).group, f = stoneFootprint(g.children[0]), s0 = slabs[0];
  assert.ok(Math.abs(f.topFace.x0 - s0.x0) < 1e-6 && Math.abs(f.top - s0.y) < 1e-6, 'the top matches the slab exactly');
});

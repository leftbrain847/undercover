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

import { test } from 'node:test';
import assert from 'node:assert';
import * as THREE from 'three';
import { makeTown } from '../src/town/world.js';
import { buildTown3D } from '../src/render/town3d.js';

// signs draw on a canvas; node has none, so give them a no-op one
globalThis.document ??= { createElement: () => ({ getContext: () => ({ fillRect() {}, strokeRect() {}, fillText() {}, measureText: () => ({ width: 10 }) }) }) };

const town = makeTown();
const { group, info } = buildTown3D(town);

test('the whole town is one merged scenery mesh plus signs', () => {
  const meshes = group.children.filter((c) => c.isMesh && c.material.vertexColors);
  assert.equal(meshes.length, 1);
  assert.ok(meshes[0].geometry.attributes.position.count > 10000);
});

test('roles get their buildings: tribunal, jail, residence with balcony, execution yard', () => {
  for (const role of ['tribunal', 'jail', 'residence', 'execution_yard']) assert.ok(info.roles[role]?.length, role);
  assert.ok(info.balconySpot && info.balconySpot.y > 3, 'balcony on the residence\'s upper floor');
});

test('perimeter wall encloses the town with one gate at the data\'s gate', () => {
  const w = info.wall, U = town.U;
  assert.ok(w.x0 < 0 && w.z0 < 0 && w.x1 > town.world.land.w * U - 1 && w.z1 > town.world.land.h * U - 1);
  assert.equal(w.gate.x, town.data.wall.gate.x * U);
  assert.equal(w.gate.width, town.data.wall.gate.width * U);
  // nothing of the wall stands in the gate opening at walking height
  const mesh = group.children.find((c) => c.isMesh && c.material.vertexColors);
  const ray = new THREE.Raycaster(new THREE.Vector3(w.gate.x - 1, 1, w.z0 - 5), new THREE.Vector3(0, 0, 1), 0, 10);
  const hits = ray.intersectObject(mesh).filter((h) => Math.abs(h.point.z - w.z0) < 0.6);
  assert.equal(hits.length, 0);
});

test('retaining wall where the player starts, and two vehicles at the gate', () => {
  const s = town.where('player_start');
  assert.ok(Math.abs(info.retaining.a.z - s.z) < 4);
  assert.deepEqual(info.vehicles.map((v) => v.kind).sort(), ['jeep', 'truck']);
  for (const v of info.vehicles) assert.ok(Math.hypot(v.x - info.wall.gate.x, v.z - info.wall.gate.z) < 15);
});

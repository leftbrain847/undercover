import { test } from 'node:test';
import assert from 'node:assert';
import * as THREE from 'three';
import { makeTown } from '../src/town/world.js';
import { buildTown3D } from '../src/render/town3d.js';

// signs draw on a canvas; node has none, so give them a no-op one
globalThis.document ??= { createElement: () => ({ getContext: () => ({ fillRect() {}, strokeRect() {}, fillText() {}, measureText: () => ({ width: 10 }) }) }) };

const town = makeTown();
const { group, info } = buildTown3D(town);

test('the town is the engine\'s ground and walls, one mesh of gate dress, and each building on its own materials', () => {
  const dress = group.children.filter((c) => c.isMesh && c.material.vertexColors);
  assert.ok(dress.length >= 1 && dress.some((m) => m.geometry.attributes.position.count > 500), 'gate towers, flags, post');
  assert.ok(group.children.some((c) => c.name === 'street_truck') && group.children.some((c) => c.name === 'street_car'), 'the engine\'s truck and tourer stand at the gate');
  assert.equal(info.buildings.length, 17);
  const seen = new Map(); // a building's materials belong to it alone, so it can fade alone
  for (const b of info.buildings) b.group.traverse((o) => { if (o.material && !Array.isArray(o.material)) { assert.ok((seen.get(o.material) ?? b.key) === b.key, `${b.key} shares a material`); seen.set(o.material, b.key); } });
});

test('roles get their buildings: tribunal, jail, residence with balcony, execution yard', () => {
  for (const role of ['tribunal', 'jail', 'residence', 'execution_yard']) assert.ok(info.roles[role]?.length, role);
  assert.ok(info.balconySpot && info.balconySpot.y > 3, 'balcony on the residence\'s upper floor');
});

test('perimeter wall encloses the town with one gate at the data\'s gate', () => {
  const w = info.wall, U = town.U;
  assert.ok(w.x0 < 0 && w.z0 < 0 && w.x1 > town.size.x - 1 && w.z1 > town.size.z - 1);
  assert.ok(Math.abs(w.gate.x - town.data.wall.gate.x * U) < U, 'the gate is where the data puts it');
  assert.ok(Math.abs(w.gate.width - town.data.wall.gate.width * U) < U);
  // the engine's wall is a run of segments with a gap at the gate: nothing stands there at walking height
  const off = town.off, covers = (x) => town.plan.walls.some((wl) => wl.kind === 'perimeter' && wl.segments.some((sg) => Math.abs(sg.z0 - (w.z0 + off)) < 0.1 && Math.abs(sg.z1 - (w.z0 + off)) < 0.1 && x + off >= Math.min(sg.x0, sg.x1) && x + off <= Math.max(sg.x0, sg.x1)));
  assert.ok(!covers(w.gate.x), 'open in the gate');
  assert.ok(covers(w.gate.x - w.gate.width) && covers(w.gate.x + w.gate.width), 'wall either side of it');
});

test('retaining wall where the player starts, and two vehicles at the gate', () => {
  const s = town.where('player_start');
  assert.ok(Math.abs(info.retaining.a.z - s.z) < 4);
  assert.deepEqual(info.vehicles.map((v) => v.kind).sort(), ['jeep', 'truck']);
  for (const v of info.vehicles) assert.ok(Math.hypot(v.x - info.wall.gate.x, v.z - info.wall.gate.z) < 15);
});

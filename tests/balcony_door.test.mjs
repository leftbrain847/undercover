import test from 'node:test'; import assert from 'node:assert/strict'; import * as THREE from 'three';
import { BALCONY_DOOR as C, throughDoor } from '../src/render/balcony_door.js';
import { buildTown3D } from '../src/render/town3d.js'; import { makeTown } from '../src/town/world.js';
import { roomToWorld } from '../vendor/3d_engine/roof_lift.js';

const { group, info } = buildTown3D(makeTown()); group.updateMatrixWorld(true);
const door = info.doors.find((d) => d.key === 'hill'), house = { x: door.x, z: door.z, turn: door.heading, y: 0.1 }, hill = info.buildings.find((b) => b.key === 'hill').group;
const hits = (x, z0, z1, y) => { const a = roomToWorld(house, { x, z: z0 }), b = roomToWorld(house, { x, z: z1 }), from = new THREE.Vector3(a.x, y, a.z), dir = new THREE.Vector3(b.x - a.x, 0, b.z - a.z), far = dir.length(); return new THREE.Raycaster(from, dir.normalize(), 0, far).intersectObject(hill, true).filter((h) => h.object.visible).length; };

test('the door to the balcony is a real opening, from both sides', () => {
  const D = info.balconyDoor; D.recess.visible = false; for (const m of D.plug) m.visible = false;
  assert.equal(hits(C.x, 1.5, -5, 6.4), 0, 'in from the balcony'); assert.equal(hits(C.x, -5, 1.5, 6.4), 0, 'out from the room');
  assert.ok(hits(C.x + 1.8, 1.5, -1, 6.4) > 0, 'the wall beside it still stands');
  D.recess.visible = true; assert.ok(hits(C.x, 1.5, -5, 6.4) > 0, 'from the street there is a lit recess behind it');
});
test('each side is drawn from the other, and only when the camera is on the near side of the wall', () => {
  const eye = (z) => roomToWorld(house, { x: 0.8, z });
  assert.deepEqual(throughDoor('balcony', house, eye(5)), { room: true, balcony: true });
  assert.deepEqual(throughDoor('balcony', house, eye(-4)), { room: false, balcony: true }, 'looking out from inside the house: the room would stand in the way');
  assert.deepEqual(throughDoor('dining_room', house, eye(-4)), { room: false, balcony: true });
  assert.equal(throughDoor('dining_room', house, eye(3)).balcony, false, 'a camera out over the balcony looks into the room, not through the rail');
  assert.equal(throughDoor('kitchen', house, eye(-9)).balcony, false); assert.equal(throughDoor(null, house, eye(20)).balcony, true);
});

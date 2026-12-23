import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createStreaming } from '../src/render/streaming.js';

test('baked furniture asked for before its room was ever built: the room is built first, and nothing fails', async () => {
  const groups = {}, rooms = {}, fineRooms = new Map(), seen = [];
  const interiors = { keys: ['club'], groups, rooms, fine: fineRooms, cut: null, frame: () => ({ x: 0, y: 0, z: 0, turn: 0 }), middle: () => ({ x: 0, z: 0 }), build(k) { groups[k] ??= new THREE.Group(); rooms[k] ??= { furniture: [] }; return groups[k]; } };
  const baked = { has: () => true, hasVehicles: () => false, load: async () => ['card_room'], give() {}, steps(k, room) { assert.ok(room, 'the room is there'); seen.push(k); return { group: new THREE.Group(), steps: [], dispose() {} }; } };
  const T = createStreaming({ renderer: {}, scene: new THREE.Scene(), camera: new THREE.PerspectiveCamera(), interiors, doorOf: () => ({ x: 0, z: 0 }), folk: { lanes: [] }, kit: null, fine: { light: {}, baked, env: () => null } });
  const it = T.S.items.get('baked:club'); assert.ok(it); for (let i = 0; i < 4 && !seen.length; i++) { T.S.items.get('room:club').levels = []; T.S.items.get('room:club').st = []; T.update({ x: 0, y: 0, z: 0, fov: 55 }, 0.2); await new Promise((ok) => setTimeout(ok, 5)); }
  assert.deepEqual(seen, ['club']); assert.equal(T.S.stats.failed, 0);
});

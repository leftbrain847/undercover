import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { STREETS } from '../src/render/surfaces.js';
import { createContacts, CONTACT } from '../src/render/contact.js';
import { DRAWN_SURFACES } from '../vendor/3d_engine/kits/street_1924/textures.js';
import { readFileSync } from 'node:fs';

test('outdoors: every surface the streets ask for is in the page', () => { const listed = readFileSync(new URL('../src/render/surface_bytes.js', import.meta.url), 'utf8'); for (const s of Object.values(STREETS.slots)) assert.match(listed, new RegExp(`^  ${s.tex}: `, 'm')); assert.ok(Object.keys(DRAWN_SURFACES).every((n) => Object.values(STREETS.slots).some((s) => s.tex === n))); });
test('contact shadows: one draw; nobody hidden, climbing, sitting or left out gets one; the fallen get a long one', () => {
  const c = createContacts(THREE), P = (o) => ({ id: 'a', x: 1, z: 2, y: 3, heading: 0, alive: true, conscious: true, hidden: false, anim: 'stand', ...o }), m = new THREE.Matrix4(), at = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3();
  assert.equal(c.update([P(), P({ hidden: true }), P({ anim: 'climb' }), P({ anim: 'sit' }), P({ id: 'player' }), P({ id: 'd', alive: false })], 'player'), 2);
  c.mesh.getMatrixAt(0, m); m.decompose(at, q, s); assert.ok(Math.abs(at.y - 3 - CONTACT.y) < 1e-5); c.mesh.getMatrixAt(1, m); m.decompose(at, q, s); assert.ok(s.x > 1.5);
  assert.equal(c.update(Array.from({ length: 90 }, () => P())), CONTACT.most);
});

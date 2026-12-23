import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createBreather, createTitle, looksOf, makeLooks, nearReady, TITLE, titleAt } from '../src/render/title.js';

test('the bar runs from empty to full through its stages and never goes back', () => {
  assert.ok(Math.abs(TITLE.stages.reduce((a, s) => a + s[1], 0) - 1) < 1e-9); let k = 0; for (const [n] of TITLE.stages) for (const p of [0, 0.5, 1]) { const q = titleAt(n, p); assert.ok(q.k >= k - 1e-9); k = q.k; } assert.ok(Math.abs(k - 1) < 1e-9);
  const i = { style: {} }, line = {}, el = { querySelector: (s) => (s === '.line' ? line : i) }, T = createTitle(el, { skip: true }); T.at('looks', 0.5); const was = line.textContent; T.at('people', 0.1); assert.equal(line.textContent.match(/\d+/)[0], was.match(/\d+/)[0]);
});

test('one object is enough for each material and way of drawing it', () => {
  const s = new THREE.Scene(), g = new THREE.BoxGeometry(), a = new THREE.MeshStandardMaterial(), b = new THREE.MeshStandardMaterial(); for (let i = 0; i < 5; i++) s.add(new THREE.Mesh(g, a)); s.add(new THREE.Mesh(g, b)); s.add(new THREE.InstancedMesh(g, a, 3)); assert.equal(looksOf(s).length, 3);
});

test('shaders are taken up as the driver has them; the scene is left as it was', async () => {
  const s = new THREE.Scene(), hid = new THREE.Group(), kid = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial()), mum = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial()); mum.add(kid); s.add(mum, hid); hid.visible = false;
  let polls = 0, used = 0; const programs = [], renderer = { info: { programs }, compile(o) { assert.equal(o.children.length, 0, 'each by itself'); const slow = programs.length === 0; programs.push({ isReady: () => !slow || ++polls > 3, getUniforms() { used++; }, getAttributes() {} }); } }, seen = [];
  const n = await makeLooks({ renderer, scene: s, camera: null, show: [hid], on: (k) => seen.push(k), breathe: () => null, wait: (f) => setImmediate(f) }); assert.equal(n, 2); assert.equal(used, 2); assert.equal(mum.children[0], kid); assert.equal(hid.visible, false); assert.deepEqual(seen, [...seen].sort((a, b) => a - b)); assert.equal(seen.at(-1), 1);
});

test('the surroundings count what is wanted and built; one that failed for good does not hold the start', () => {
  const it = (want, state, more = {}) => ({ want, st: [{ state, ...more }] }), S = { items: new Map([[1, it(0, 'built')], [2, it(0, 'loading')], [3, it(-1, 'idle')], [4, it(0, 'idle', { after: Infinity, tries: 4 })]]), settled: () => false }; assert.deepEqual(nearReady(S), { k: 2 / 3, done: false });
});

test('the page breathes only when its slice is used up', async () => { let t = 0; const b = createBreather(10, (f) => { t += 16; f(); }, () => t); assert.equal(b(), null); t = 11; const p = b(); assert.ok(p?.then); await p; assert.equal(b(), null); });

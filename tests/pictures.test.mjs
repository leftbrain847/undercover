import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createKeeper, PICTURES, rememberPictures, scaledPicture } from '../src/render/pictures.js';
import { aheadOf, bytesOf, detailOf } from '../src/render/assets.js';

/** A stand-in for the browser: pictures that know whether they were let go of. */
function browser(size = 1024) {
  const made = [], on = { async createImageBitmap(src, o) { if (on.broken) throw new Error('no'); const n = o?.resizeWidth, im = { width: n ?? size, height: o?.resizeHeight ?? size, closed: false, close() { this.closed = true; this.width = this.height = 0; } }; made.push(im); return im; } }; rememberPictures(on); return { on, made };
}
const sceneOf = (...maps) => { const s = new THREE.Scene(); for (const map of maps) s.add(new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshStandardMaterial({ map }))); return s; };
const texture = async (on) => { const t = new THREE.Texture(await on.createImageBitmap(new Blob(['x']))); t.needsUpdate = true; return t; };

test('a picture is let go of once the GPU has it, not before, and keeps its size', async () => {
  const { on, made } = browser(), a = await texture(on), b = await texture(on), up = new Set([a]), K = createKeeper({ uploaded: (t) => up.has(t) }), S = sceneOf(a, b);
  assert.equal(K.sweep(S), 1); assert.ok(made[0].closed); assert.ok(!made[1].closed, 'the GPU has not got this one'); assert.deepEqual([a.image.width, a.image.height], [1024, 1024]); assert.equal(K.sweep(S), 0);
  up.add(b); assert.equal(K.sweep(S), 1); a.dispose(); assert.equal(K.held.size, 1, 'a texture that is gone is forgotten');
});

test('a picture shared by two textures waits for both', async () => {
  const { on, made } = browser(), a = await texture(on), b = a.clone(); b.needsUpdate = true; const up = new Set([a]), K = createKeeper({ uploaded: (t) => up.has(t) }), S = sceneOf(a, b);
  assert.equal(K.sweep(S), 0); up.add(b); assert.equal(K.sweep(S), 1); assert.ok(made[0].closed); assert.equal(K.held.size, 2);
});

test('when the graphics are lost nothing is sent, and when they are back every picture is', async () => {
  const { on, made } = browser(), T = await Promise.all([1, 2, 3, 4, 5, 6].map(() => texture(on))), K = createKeeper({ uploaded: () => true }), S = sceneOf(...T); K.sweep(S); assert.ok(made.every((m) => m.closed));
  K.onLost(); for (const t of T) assert.equal(t.version, 0, 'three leaves a texture at version 0 alone'); assert.equal(K.sweep(S), 0);
  assert.equal(await K.onRestored(), 0); for (const t of T) { assert.ok(t.version > 0); assert.ok(!t.image.closed && t.image.width === 1024, 'a real picture again'); }
  assert.equal(K.sweep(S), 6, 'and they are let go of again'); K.onLost(); on.broken = true; assert.equal(await K.onRestored(), 6, 'it says how many it could not bring back');
});

test('detail maps come in smaller, colours whole; the big one is let go of at once', async () => {
  const { on, made } = browser(), im = await scaledPicture(new Blob(['x']), 512, {}, on); assert.equal(im.width, 512); assert.ok(made[0].closed); assert.equal((await scaledPicture(new Blob(['x']), 0, {}, on)).width, 1024);
  assert.equal(detailOf('a/market_normal.s.webp'), PICTURES.detailPx); assert.equal(detailOf('a/market_orm.s.webp'), PICTURES.detailPx); assert.equal(detailOf('a/market_color.s.webp'), 0);
});

test('files fetched ahead are not fetched again; one that fails is asked for when it is needed', async () => {
  let n = 0; const ok = async () => { n++; return new Response(new Uint8Array([7])); }, no = async () => { throw new Error('dropped'); };
  await aheadOf([{ url: 'r/ahead.webp' }], { tries: 1, waitMs: 0 }, ok); assert.deepEqual(await bytesOf({ url: 'r/ahead.webp' }, undefined, no), new Uint8Array([7])); assert.equal(n, 1);
  await aheadOf([{ url: 'r/bad.webp' }], { tries: 1, waitMs: 0 }, no); assert.deepEqual(await bytesOf({ url: 'r/bad.webp' }, undefined, ok), new Uint8Array([7]));
});

test('packed pictures: those a shader keeps to itself are let go of too, and all of them are packed again after a loss', async () => {
  const { on } = browser(), a = await texture(on), b = await texture(on), c = await texture(on), all = new Set(), packs = []; // a: in the scene; b: only the packer knows it; c: packed just now, not let go of yet
  const packer = { all, async pack(t) { packs.push(t); t.userData.packed = {}; all.add(t); return true; }, unpack(t) { delete t.userData.packed; all.delete(t); } }; await packer.pack(a); await packer.pack(b); packs.length = 0;
  const K = createKeeper({ packer, uploaded: () => true }), S = sceneOf(a); assert.equal(K.sweep(S), 2); await packer.pack(c); packs.length = 0; const v = c.version;
  K.onLost(); assert.ok(!c.userData.packed && c.version > v, 'c goes up again from its picture'); assert.equal(a.version, 0); assert.equal(await K.onRestored(), 0); assert.deepEqual(new Set(packs), new Set([a, b])); assert.ok(a.userData.packed && b.userData.packed && !a.image.closed);
});

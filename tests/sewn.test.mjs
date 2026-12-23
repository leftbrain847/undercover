import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { SEWN, WORN, sewnSet, withCap } from '../src/render/sewn.js';
import { clothesFiles, clothesModule } from '../scripts/list_clothes.mjs';
import { UNIFORM_MAP } from '../src/render/uniform_map.js';
import { BUILD, buildSplit } from '../scripts/build.mjs';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

test('every rank, the staff, the hero and the prisoner wear sewn clothes the kit has', () => {
  assert.deepEqual(Object.keys(SEWN.sets).sort(), ['bus_boy', 'chef', 'colonel', 'general', 'hero', 'line_cook', 'prisoner', 'private', 'sergeant', 'server']);
  for (const [i, k] of Object.keys(SEWN.sets).entries()) { assert.ok(UNIFORM_MAP[k], k); assert.ok(WORN[i]?.wear.length > 1, k); const s = sewnSet(k); for (const n of s.wear) assert.ok(s.looks[n], `${k}: ${n}`); }
  assert.equal(sewnSet('private').looks.field_tunic.cloth.color, SEWN.sets.private.recolor['#6b6e4e']); assert.equal(sewnSet('underwear'), null);
});

test('nobody in uniform wears white gloves', () => { for (const k of ['colonel', 'sergeant', 'private']) assert.equal(UNIFORM_MAP[k].cutPatch.gloves, false, k); });

test('the list of clothes files is the one the kit gives', () => { assert.equal(readFileSync(new URL('../src/render/clothes_bytes.js', import.meta.url), 'utf8'), clothesModule()); assert.ok(clothesFiles().length > 20); });

test('the old cap stays on over sewn clothes, and only the marks go to the cloth', () => {
  const o = withCap({ key: 'x', atlas: () => [{ key: 'm0' }] }, { headwear: 'hat', atlas: () => [{ key: 'badge' }], pieces: () => [{ bone: 'Head' }, { bone: 'Spine2' }] });
  assert.equal(o.key, 'x'); assert.equal(o.headwear, 'hat'); assert.deepEqual(o.atlas().map((a) => a.key), ['m0', 'badge']); assert.deepEqual(Object.keys(o.prints({ m0: [], badge: [] })), ['m0']); assert.deepEqual(o.pieces(), [{ bone: 'Head' }]);
  const capped = { key: 'z', headwear: 'hat' }; assert.equal(withCap(capped, { headwear: 'hat', pieces: () => [{ bone: 'Head' }] }), capped, 'never two caps');
  const plain = { key: 'y' }; assert.equal(withCap(plain, { headwear: 'none', pieces: () => [] }), plain);
});

test('sewn clothes are never part of the start-up download', async () => {
  const out = mkdtempSync(join(tmpdir(), 'uc-sewn-')); try { const r = await buildSplit(resolve(import.meta.dirname, '..'), BUILD, out); const is = (u) => /\/(clothes|work_shirt|field_tunic|dress_tunic|prison_smock)/.test(u); assert.ok(![...r.files.keys()].some(is)); assert.ok([...r.streamed.keys()].filter(is).length >= 13); } finally { rmSync(out, { recursive: true, force: true }); }
});

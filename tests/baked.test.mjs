import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';
import '../src/town/town_rooms.js';
import { makeRoom } from '../src/render/rooms.js';
import { BAKED, bakedAssets, bakedPlaces, bakedSets, splitFurniture } from '../src/render/baked.js';
import { SETS } from '../vendor/3d_engine/kits/street_1924/base/sets/index.js';
import { propItems } from '../vendor/3d_engine/prop_sets.js';
import { bakedModule } from '../scripts/list_baked.mjs';

const ITEMS = propItems(SETS), KEYS = Object.keys(BAKED.rooms), file = (s, f) => new URL(`../vendor/3d_engine/kits/street_1924/base/assets/${s}/${f}`, import.meta.url);
export const BAKED_BUDGET = { roomMB: 4.6 }; // what walking into a room may fetch on top of its surfaces

test('baked furniture: every replaced piece has one item, standing where the piece stood', () => {
  for (const k of KEYS) { const { room } = makeRoom(k), { stay, go } = splitFurniture(k, room.furniture), P = bakedPlaces(k, room); assert.equal(stay.length + go.length, room.furniture.length, k); assert.ok(go.length > 0, k);
    for (const f of go) { const mine = P.filter((p) => p.item === f.item && p.x > f.box.minX - 0.05 && p.x < f.box.maxX + 0.05 && p.z > f.box.minZ - 0.05 && p.z < f.box.maxZ + 0.05); assert.ok(mine.length >= 1, `${k} ${f.kind}`); const mid = [mine.reduce((a, p) => a + p.x, 0) / mine.length, mine.reduce((a, p) => a + p.z, 0) / mine.length]; assert.ok(Math.hypot(mid[0] - f.x, mid[1] - f.z) < 0.02, `${k} ${f.kind} centred`); } assert.ok(P.length >= go.length + (BAKED.rooms[k].add?.length ?? 0), `${k}: every small thing found its place`);
    for (const p of P) { assert.ok(ITEMS[p.item], p.item); assert.ok(p.scale.every((s) => s >= Math.min(BAKED.scale[0], BAKED.rooms[k].least ?? 0.75) && s <= BAKED.scale[1]), `${k} ${p.item} ${p.scale}`); assert.ok(Math.abs(p.x) < room.size.w / 2 && Math.abs(p.z) < room.size.d / 2 && p.y < room.size.h, `${k} ${p.item}`); } }
});

test('baked furniture: what a room fetches stays inside its budget, and the list of files is current', () => {
  for (const k of KEYS) { const mb = bakedSets(k).flatMap((s) => [`${s}.glb`, ...['color', 'normal', 'orm'].map((m) => `${s}_${m}.s.webp`)].map((f) => statSync(file(s, f)).size)).reduce((a, b) => a + b, 0) / 1e6; assert.ok(mb < BAKED_BUDGET.roomMB, `${k} ${mb.toFixed(1)} MB`); }
  assert.equal(readFileSync(new URL('../src/render/baked_bytes.js', import.meta.url), 'utf8'), bakedModule(bakedAssets()));
});

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';
import { makeRoom } from '../src/render/rooms.js';
import { BAKED, bakedAssets, bakedPlaces, bakedSets, splitFurniture } from '../src/render/baked.js';
import { SETS } from '../vendor/3d_engine/kits/street_1924/base/sets/index.js';
import { propItems } from '../vendor/3d_engine/prop_sets.js';
import { bakedModule } from '../scripts/list_baked.mjs';

const ITEMS = propItems(SETS), KEYS = Object.keys(BAKED.rooms), file = (s, f) => new URL(`../vendor/3d_engine/kits/street_1924/base/assets/${s}/${f}`, import.meta.url);
export const BAKED_BUDGET = { roomMB: 4.6 }; // what walking into a room may fetch on top of its surfaces

test('baked furniture: every replaced piece has one item, standing where the piece stood', () => {
  for (const k of KEYS) { const { room } = makeRoom(k), { stay, go } = splitFurniture(k, room.furniture), P = bakedPlaces(k, room); assert.equal(stay.length + go.length, room.furniture.length, k); assert.ok(go.length > 0, k);
    if (BAKED.rooms[k].split) continue; // counted piece by piece below
    go.forEach((f, i) => { assert.equal(P[i].item, f.item); assert.deepEqual([P[i].x, P[i].z], [f.x, f.z]); }); assert.equal(P.length, go.length + (BAKED.rooms[k].add?.length ?? 0), `${k}: every small thing found its place`);
    for (const p of P) { assert.ok(ITEMS[p.item], p.item); assert.ok(p.scale.every((s) => s >= Math.min(BAKED.scale[0], BAKED.rooms[k].least ?? 1) && s <= BAKED.scale[1]), `${k} ${p.item} ${p.scale}`); assert.ok(Math.abs(p.x) < room.size.w / 2 && Math.abs(p.z) < room.size.d / 2 && p.y < room.size.h, `${k} ${p.item}`); } }
});

test('baked furniture: what a room fetches stays inside its budget, and the list of files is current', () => {
  for (const k of KEYS) { const mb = bakedSets(k).flatMap((s) => [`${s}.glb`, ...['color', 'normal', 'orm'].map((m) => `${s}_${m}.s.webp`)].map((f) => statSync(file(s, f)).size)).reduce((a, b) => a + b, 0) / 1e6; assert.ok(mb < BAKED_BUDGET.roomMB, `${k} ${mb.toFixed(1)} MB`); }
  assert.equal(readFileSync(new URL('../src/render/baked_bytes.js', import.meta.url), 'utf8'), bakedModule(bakedAssets()));
});

// Long furniture made of several baked pieces. Written out by hand, so a change in the layout has to be meant: room -> { item: how many stand in it }, small things included.
const COUNTS = {
  bank: { bank_counter: 3, vault_door: 1, clerk_desk: 4, filing_cabinet: 5 },
  club: { bar_counter: 2, bar_stool: 7, bentwood_chair: 14 },
  church: { church_altar: 1, church_pew: 28, votive_stand: 1 },
};
const SMALL = { church: [['votive_stand', -4.5, -3.6, Math.PI / 2]] }; // the small things: item, x, z, which way it faces
const STRETCH = { bank_counter: [1.0, 1.1], bar_counter: [1.1, 1.25], church_pew: [0.75, 0.8] }; // how much each is stretched along its length

const faces = (a, b) => Math.cos(a - b) > 0.9999;
/** What is wrong with a room's layout: [] when every piece is there once, in its place, end to end, on the floor. */
function faults(k, P) {
  const bad = [], { room } = makeRoom(k), { go } = splitFurniture(k, room.furniture), R = BAKED.rooms[k], have = {}; for (const p of P) have[p.item] = (have[p.item] ?? 0) + 1;
  for (const i of new Set([...Object.keys(have), ...Object.keys(COUNTS[k])])) if ((have[i] ?? 0) !== (COUNTS[k][i] ?? 0)) bad.push(`${i}: ${have[i] ?? 0}, not ${COUNTS[k][i] ?? 0}`);
  for (const p of P) if (p.y !== 0) bad.push(`${p.item} floats at ${p.y}`);
  for (const p of P) { if (!(Math.abs(p.x) < room.size.w / 2 && Math.abs(p.z) < room.size.d / 2)) bad.push(`${p.item} outside the room`); p.scale.forEach((v, i) => { if (!(i === 0 && STRETCH[p.item]) && (v < BAKED.scale[0] || v > BAKED.scale[1])) bad.push(`${p.item} scaled ${v}`); }); } // the same limits as every other room
  for (const [i, x, z, ry] of SMALL[k] ?? []) if (P.filter((p) => p.item === i && Math.hypot(p.x - x, p.z - z) < 0.001 && faces(p.ry, ry)).length !== 1) bad.push(`${i} is not at ${x}, ${z}`);
  if ((SMALL[k] ?? []).length !== (R.add ?? []).length) bad.push('a small thing is not in the list');
  for (const f of go) {
    const n = R.split[f.kind] ?? 1, w = f.box.maxX - f.box.minX, d = f.box.maxZ - f.box.minZ, alongX = w > d, L = Math.max(w, d), at = P.filter((p) => p.item === f.item && Math.abs(p.x - f.x) <= (n > 1 && alongX ? L / 2 : 0.001) && Math.abs(p.z - f.z) <= (n > 1 && !alongX ? L / 2 : 0.001));
    if (at.length !== n) { bad.push(`${f.kind} at ${f.x}, ${f.z}: ${at.length} pieces, not ${n}`); continue; } for (const p of at) if (!faces(p.ry, f.heading)) bad.push(`${f.item} faces the wrong way`); if (n === 1) continue;
    const u = at.map((p) => (alongX ? p.x - f.x : p.z - f.z)).sort((a, b) => a - b), long = at.map((p) => ITEMS[f.item].size[0] * p.scale[0]);
    u.forEach((x, i) => { if (Math.abs(x - ((i + 0.5) / n - 0.5) * L) > 0.001) bad.push(`${f.kind}: piece ${i} at ${x}`); }); for (const l of long) if (Math.abs(l - L / n) > 0.001) bad.push(`${f.kind}: a piece ${l} m long leaves a gap or overlaps`);
    for (const p of at) { const [lo, hi] = STRETCH[f.item]; if (p.scale[0] < lo || p.scale[0] > hi) bad.push(`${f.item} stretched ${p.scale[0]}`); }
  }
  return bad;
}

test('baked furniture in several pieces: the exact count, each in its place, end to end, on the floor', () => {
  assert.deepEqual(KEYS.filter((k) => BAKED.rooms[k].split).sort(), Object.keys(COUNTS).sort());
  for (const k of Object.keys(COUNTS)) assert.deepEqual(faults(k, bakedPlaces(k, makeRoom(k).room)), [], k);
});

test('and that check sees a missing piece, a doubled one, one moved or turned, pieces stacked in one spot, and one in the air', () => {
  for (const k of Object.keys(COUNTS)) {
    const P = () => bakedPlaces(k, makeRoom(k).room), n = P().length; for (let i = 0; i < n; i++) assert.ok(faults(k, P().filter((_, j) => j !== i)).length, `${k}: piece ${i} missing`);
    assert.ok(faults(k, [...P(), ...P()]).length, `${k} doubled`); for (let i = 0; i < n; i++) { const Q = P(); Q.push({ ...Q[i] }); assert.ok(faults(k, Q).length, `${k}: piece ${i} doubled`); }
    const S = P(), item = Object.keys(STRETCH).find((q) => S.some((p) => p.item === q)), [a, b] = S.filter((p) => p.item === item); Object.assign(b, { x: a.x, z: a.z }); assert.ok(faults(k, S).length, `${k} stacked`);
    for (let i = 0; i < n; i++) for (const change of [{ ry: Math.PI }, { ry: Math.PI / 2 }, { x: 0.2 }, { z: 0.2 }]) { const Q = P(); for (const [a, d] of Object.entries(change)) Q[i][a] += d; assert.ok(faults(k, Q).length, `${k}: piece ${i} ${Object.keys(change)[0]} changed`); }
    const F = P(); F[0].y = 0.4; assert.ok(faults(k, F).length, `${k} floating`);
  }
});

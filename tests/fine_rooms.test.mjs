// The rooms in full: every room has a finish, a light baked for the room as it stands now, and pictures shared and let go of.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, statSync } from 'node:fs';
import * as THREE from 'three';
import { buildRooms, ROOMS } from '../src/render/rooms.js';
import { FINE, fineJobs, fineLamps, fineSpec, fineSurfaces } from '../src/render/fine_rooms.js';
import { createShelf } from '../src/render/streaming.js';
import { lightPrint } from '../scripts/bake_rooms.mjs';
import { buildSplit } from '../scripts/build.mjs';

export const FINE_BUDGET = { roomKB: 1100, lightKB: 30 }; // what walking up to a room may fetch (its pictures; shared ones count each time), and its light
const at = (p) => new URL(`../${p}`, import.meta.url), light = (k, s) => at(`data/light/${k}${s}`);

test('fine rooms: each drawn room has a finish and a light, and the light was baked for the room as it is now', () => {
  const made = JSON.parse(readFileSync(at('data/light/made.json'), 'utf8'));
  for (const k of Object.keys(ROOMS.rooms)) {
    assert.ok(FINE.rooms[k], k); let kb = 0; for (const s of ['.webp', '_d.webp', '.json']) { assert.ok(existsSync(light(k, s)), k + s); kb += statSync(light(k, s)).size / 1024; } assert.ok(kb < FINE_BUDGET.lightKB, `${k} ${kb.toFixed(0)} KB`);
    assert.equal(lightPrint(k), made[k], `${k} changed since its light was baked: node scripts/bake_rooms.mjs ../3d_engine ${k}`);
    let sheets = 0; for (const n of fineSurfaces(k)) for (const m of 'cnr') sheets += statSync(at(`vendor/3d_engine/kits/street_1924/rooms/assets/${n}_${m}.webp`)).size / 1024; assert.ok(sheets < FINE_BUDGET.roomKB, `${k} pictures ${sheets.toFixed(0)} KB`);
  }
});

test('fine rooms: the way in stays where the sim has it, and every lamp hangs inside the room', () => {
  const R = buildRooms(); for (const k of Object.keys(ROOMS.rooms)) { const s = fineSpec(k, R.rooms[k]), D = R.rooms[k].walk.door; assert.equal(s.doors[0].u, D.x); assert.equal(s.doors[0].w, D.width); const L = fineLamps(k, R.rooms[k]); assert.ok(L.length, k); for (const l of L) assert.ok(Math.abs(l.x) < s.w / 2 && Math.abs(l.z) < s.d / 2 && l.y > 1 && l.y < s.h, k); }
});

test('fine rooms: built in small steps, swapped in at once, and put back as it was when let go', () => {
  const R = buildRooms(), k = 'dining', g = R.groups[k], pic = { width: 1, height: 1 }, maps = () => ({ c: new THREE.Texture(pic), n: new THREE.Texture(pic), r: new THREE.Texture(pic) }), json = JSON.parse(readFileSync(light(k, '.json'), 'utf8')), wood = g.getObjectByName('kit_wood'), was = wood.material;
  let out = null; for (const j of fineJobs({ key: k, g, room: R.rooms[k], maps, light: { json, image: pic, way: pic }, env: null, cut: R.cut })) out = j(); assert.equal(g.getObjectByName('fine').visible, false, 'nothing shows until it is all there'); assert.equal(g.getObjectByName('floor').visible, true);
  for (const q of out.swap) q.was = q.mesh.material; out.show(); assert.equal(g.getObjectByName('fine').visible, true); assert.equal(g.getObjectByName('floor').visible, false); assert.notEqual(wood.material, was); for (const n of ['fine_floor', 'fine_wall', 'fine_panel', 'dressing_ceiling_ceiling']) assert.ok(g.getObjectByName(n), n);
  R.view(k, { ...R.toWorld(k, { x: 0, z: 0 }), y: 9 }); assert.equal(g.getObjectByName('dressing_ceiling_ceiling').visible, false, 'from above the ceiling is off'); assert.equal(g.getObjectByName('ceiling').visible, false);
  out.dispose(); assert.equal(g.getObjectByName('fine'), undefined); assert.equal(g.getObjectByName('floor').visible, true); assert.equal(wood.material, was);
});

test('fine rooms: two rooms share a picture, and it goes when both are done with it', async () => {
  let n = 0, closed = 0; const S = createShelf(THREE, { plaster: { c: 1, n: 2, r: 3 } }, async () => { n++; return { width: 1, height: 1, close: () => closed++ }; }), a = await S.take('plaster'), b = await S.take('plaster'); assert.equal(a, b); assert.equal(n, 3);
  S.give('plaster'); await 0; assert.equal(closed, 0); S.give('plaster'); await new Promise((r) => setTimeout(r, 1)); assert.equal(closed, 3); assert.equal(S.held.size, 0);
});

test('split build: what the rooms need is not asked for at the start', async () => { const { files, streamed, out } = await buildSplit(new URL('..', import.meta.url).pathname, undefined, '/tmp/uc_split_test'), html = readFileSync(`${out}/index.html`, 'utf8'); assert.ok(streamed.size >= 60); for (const u of streamed.keys()) { assert.ok(!files.has(u)); assert.ok(!html.includes(u)); } });

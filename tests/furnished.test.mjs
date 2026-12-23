// The rooms' drawn furniture and pictures (3D_engine street kit) in the game: what they cost, and that the plain pieces come back.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';
import * as THREE from 'three';
import { buildRooms, ROOMS } from '../src/render/rooms.js';
import { fineArt, fineJobs, fineSurfaces } from '../src/render/fine_rooms.js';
import { FINE_BUDGET } from './fine_rooms.test.mjs';

const at = (p) => new URL(`../${p}`, import.meta.url), KIT = 'vendor/3d_engine/kits/street_1924/rooms/';
test('furnished: surfaces and paintings together stay inside the room budget', () => { for (const k of Object.keys(ROOMS.rooms)) { let kb = 0; for (const n of fineSurfaces(k)) for (const m of 'cnr') kb += statSync(at(`${KIT}assets/${n}_${m}.webp`)).size / 1024; for (const n of fineArt(k)) kb += statSync(at(`${KIT}art/${n.slice(4)}.webp`)).size / 1024; assert.ok(kb < FINE_BUDGET.roomKB, `${k} ${kb.toFixed(0)} KB`); } });
test('furnished: every room draws in few pieces, and letting go puts the plain furniture back', () => {
  const R = buildRooms(), pic = { width: 1, height: 1 }, T = () => new THREE.Texture(pic); for (const k of Object.keys(ROOMS.rooms)) { const g = R.groups[k], wood = g.getObjectByName('kit_wood'), shape = wood.geometry, look = wood.material, json = JSON.parse(readFileSync(at(`data/light/${k}.json`), 'utf8')); let out; for (const j of fineJobs({ key: k, g, room: R.rooms[k], maps: () => ({ c: T(), n: T(), r: T() }), light: { json, image: pic, way: pic }, env: null, cut: R.cut })) out = j();
    for (const q of out.swap) q.was = q.mesh.material; out.show(); assert.notEqual(wood.geometry, shape, k); let n = 0; g.traverse((o) => { if (o.isMesh && o.visible) n++; }); assert.ok(n < 60, `${k} ${n} meshes`); out.dispose(); assert.equal(wood.geometry, shape); assert.equal(wood.material, look); }
});
test('furnished: the worker draws the very same room the page would, and a page without one does it itself', async () => {
  const { createFurnisher, packShapes } = await import('../src/render/furnish.js'), { furnishAsk } = await import('../src/render/fine_rooms.js'), { shapePen } = await import('../vendor/3d_engine/shape_pen.js'), { furnishRoom, hangPictures } = await import('../vendor/3d_engine/kits/street_1924/rooms/furniture.js');
  const R = buildRooms(), q = structuredClone(furnishAsk('dining', R.rooms.dining)), a = shapePen(q.seed), b = shapePen(ROOMS.seed); furnishRoom(a, q.kind, q.room, { variant: q.variant }); hangPictures(a, q.room.size, q.dress); furnishRoom(b, ROOMS.rooms.dining.kind, R.rooms.dining); hangPictures(b, R.rooms.dining.size, ROOMS.rooms.dining.dress);
  const A = packShapes(a).shapes, B = packShapes(b).shapes; assert.deepEqual(Object.keys(A), Object.keys(B)); for (const k of Object.keys(A)) assert.deepEqual(A[k].position, B[k].position, k);
  assert.equal(await createFurnisher(null).ask(q), null); const F = createFurnisher(() => { const w = { postMessage(m) { setTimeout(() => w.onmessage({ data: { id: m.id, shapes: { wood: 1 } } }), 0); } }; return w; }); assert.deepEqual(await F.ask(q), { wood: 1 }); const bad = createFurnisher(() => { throw new Error('no workers here'); }); assert.equal(await bad.ask(q), null); assert.equal(bad.alive, false);
});
test('opening: the camera turns just far enough that no building stands in the picture', async () => { const { clearTurn } = await import('../src/render/intro.js'); assert.equal(clearTurn(0, { x: 0, z: 0 }, [[20, 20, 30, 30]]), 0); const t = clearTurn(0, { x: 0, z: 0 }, [[-1, 3, 6, 9]]); assert.ok(t < 0 && t > -Math.PI / 2, `${t}`); });

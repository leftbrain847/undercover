#!/usr/bin/env node
// Bake each room's light (3D_engine tools/bake) into data/light/<room>.webp, _d.webp and .json. Run it when a room, its furniture or its lamps change:
//   node scripts/bake_rooms.mjs ../3d_engine [room ...]
// tests/fine_rooms.test.mjs fails when a room no longer matches what was baked (data/light/made.json holds a fingerprint of each).
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import * as THREE from 'three';
import { Matrix4, Mesh } from 'three';
import { shapePen } from '../vendor/3d_engine/shape_pen.js';
import { furnishRoom } from '../vendor/3d_engine/kits/street_1924/rooms/furniture.js';
import { HOUSE_VIEW, buildHall } from '../src/render/house_view.js';
import { HOUSE } from '../src/town/house.js';
import { roomShell } from '../vendor/3d_engine/room_shell.js';
import { allRooms, makeRoom, ROOMS } from '../src/render/rooms.js';
import { BAKED, bakedPlaces, bakedSets, splitFurniture } from '../src/render/baked.js';
import { gltfMeshoptBytes } from '../vendor/3d_engine/asset_urls.js';
import { fineOf, fineLamps, fineSpec } from '../src/render/fine_rooms.js';

/** What a room's light depends on, in a few letters: its shell, its lamps and where its furniture stands. */
export function lightPrint(key) { const { room } = makeRoom(key), r = (v) => (typeof v === 'number' ? +v.toFixed(3) : v); return createHash('sha256').update(JSON.stringify([fineSpec(key, room), fineLamps(key, room), room.furniture.map((f) => [f.kind, f.box, f.top]), ...(BAKED.rooms[key] ? [bakedPlaces(key, room), ...(BAKED.rooms[key].drawnShade ? [BAKED.rooms[key].drawnShade] : [])] : [])], (_, v) => r(v))).digest('hex').slice(0, 12); }
/** The same for the two halves of the general's hall (house_view.js). */
export function hallPrint() { const { parts, lamps, chandeliers, under } = HOUSE_VIEW; return createHash('sha256').update(JSON.stringify([parts, lamps, chandeliers, under, HOUSE.stairs, HOUSE.upper, HOUSE.hall, HOUSE.landing])).digest('hex').slice(0, 12); }
/** One half's shell and lamps in its own frame, and everything else in the hall as what casts shade in it. */
export function hallHalf(name) {
  const { group } = buildHall(), at = HOUSE_VIEW.parts[name].at, loose = []; group.updateMatrixWorld(true); const back = new Matrix4().makeTranslation(-at.x, -at.y, -at.z);
  group.traverse((o) => { if (!o.isMesh || /glass|lit|candle|rod|metal/.test(o.name) || (o.parent.name === name && o.name.startsWith('shell_'))) return; if (o.parent.name !== name && /shell_(trim|panel|frame|cornice|curtain)/.test(o.name)) return; const m = new Mesh(o.geometry); m.matrixAutoUpdate = false; m.matrix.copy(back).multiply(o.matrixWorld); m.matrixWorld.copy(m.matrix); m.updateWorldMatrix = () => {}; m.userData.albedo = /wall|ceiling|riser|string/.test(o.name) ? 0.65 : 0.3; loose.push(m); });
  return { shell: roomShell(HOUSE_VIEW.parts[name].spec), loose, lamps: HOUSE_VIEW.lamps.map((l) => ({ ...l, x: l.x - at.x, y: l.y - at.y, z: l.z - at.z })) };
}
/** Kinds of furniture whose drawn shape casts the shade though a baked piece is shown. */
const drawnShade = (key) => BAKED.rooms[key]?.drawnShade ?? [];
/** What stands in the room, as meshes that cast shade: the furniture as it is drawn. */
export function looseOf(room, key) { const pen = shapePen(allRooms()[key].seed ?? ROOMS.seed); furnishRoom(pen, allRooms()[key].kind, BAKED.rooms[key] ? { ...room, furniture: [...splitFurniture(key, room.furniture).stay, ...splitFurniture(key, room.furniture).go.filter((f) => drawnShade(key).includes(f.kind))] } : room, { variant: allRooms()[key].variant }); return Object.entries(pen.shapes(THREE)).filter(([k]) => !/clear|art|rug/.test(k)).map(([, g]) => new Mesh(g)); }

/** The baked furniture (src/render/baked.js) as shade casters: each item's middle level where it stands. */
export async function bakedLoose(room, key) {
  if (!BAKED.rooms[key]) return []; const drawn = drawnShade(key).map((k) => BAKED.rooms[key].swap[k]); const geo = new Map(); for (const s of bakedSets(key)) { const b = readFileSync(new URL(`../vendor/3d_engine/kits/street_1924/base/assets/${s}/${s}.glb`, import.meta.url)), g = await gltfMeshoptBytes(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength)); g.scene.updateMatrixWorld(true); g.scene.traverse((m) => { if (!m.isMesh) return; let n = m; while (n && !/_lod\d$/.test(n.name)) n = n.parent; if (n) geo.set(n.name, m); }); }
  return bakedPlaces(key, room).filter((p) => !/glass/.test(p.item) && !drawn.includes(p.item)).map((p) => { const src = geo.get(`${p.item}_lod1`), g = src.geometry.index ? src.geometry.toNonIndexed() : src.geometry.clone(), A = g.attributes.position, P = new Float32Array(A.count * 3), v = new THREE.Vector3(), M = new Matrix4().compose(new THREE.Vector3(p.x, p.y, p.z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), p.ry), new THREE.Vector3(...p.scale)).multiply(src.matrixWorld);
    for (let i = 0; i < A.count; i++) { v.fromBufferAttribute(A, i).applyMatrix4(M); P.set([v.x, v.y, v.z], i * 3); } const out = new THREE.BufferGeometry(); out.setAttribute('position', new THREE.BufferAttribute(P, 3)); out.computeVertexNormals(); return new Mesh(out); });
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const [engine, ...only] = process.argv.slice(2), { bakeRoom } = await import(pathToFileURL(resolve(engine, 'tools/bake/bake.mjs')).href), file = 'data/light/made.json', made = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : {};
  for (const key of only.length ? only.filter((k) => fineOf(k)) : Object.keys(allRooms())) { const { room } = makeRoom(key), t = Date.now(); const r = await bakeRoom({ shell: roomShell(fineSpec(key, room)), loose: [...looseOf(room, key), ...await bakedLoose(room, key)], lamps: fineLamps(key, room), file: `data/light/${key}` }); made[key] = lightPrint(key); console.log(key.padEnd(10), `${r.width}x${r.height}`, `${(r.bytes / 1024).toFixed(0)} KB`, `${((Date.now() - t) / 1000).toFixed(1)} s`, r.range.join(' ')); }
  for (const key of only.length ? only.filter((k) => k.startsWith('hall')) : Object.keys(HOUSE_VIEW.parts)) { const t = Date.now(), r = await bakeRoom({ ...hallHalf(key), file: `data/light/${key}` }); made[key] = hallPrint(); console.log(key.padEnd(10), `${r.width}x${r.height}`, `${(r.bytes / 1024).toFixed(0)} KB`, `${((Date.now() - t) / 1000).toFixed(1)} s`, r.range.join(' ')); }
  writeFileSync(file, JSON.stringify(Object.fromEntries([...Object.keys(allRooms()), ...Object.keys(HOUSE_VIEW.parts)].filter((k) => made[k]).map((k) => [k, made[k]])), null, 1) + '\n');
}

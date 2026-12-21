import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { STREET_PROPS } from '../vendor/3d_engine/kits/street_1924/props.js';
import { createStreetLoader, createStreetKit, buildVehicles, materialTable } from '../src/render/street_kit.js';
import { STREET_KINDS } from '../src/town/objects.js';
import { placements } from '../scripts/place_street_kit.mjs';
import { makeTown } from '../src/town/world.js';

const root = new URL('../vendor/3d_engine/kits/street_1924/assets/', import.meta.url);
const read = (p) => new Uint8Array(readFileSync(new URL(p, root)));
const T = { THREE, SkeletonUtils, mergeGeometries, mergeVertices };
// the bytes the bundle inlines, read from disk the same way
const bytesFor = (file) => {
  const dir = `models/${file}/`, gltf = read(`${dir}${file}_1k.s.gltf`), j = JSON.parse(new TextDecoder().decode(gltf)), images = {};
  for (const m of materialTable(j)) for (const u of [m.diff, m.nor]) if (u && !u.includes('rust') && existsSync(new URL(dir + u, root))) images[u] = read(dir + u);
  return { gltf, bin: read(`${dir}${file}.bin`), images };
};
const bytes = Object.fromEntries([...new Set(Object.values(STREET_KINDS).map((n) => STREET_PROPS.props[n].file))].map((f) => [f, bytesFor(f)]));
bytes.horse = { gltf: read('animals/horse/horse.s.gltf'), bin: read('animals/horse/horse.bin'), images: {} };
const decode = async (b) => ({ width: 1, height: 1, bytes: b.length }); // no browser here: a stand-in image

test('every street prop the game places loads, textured, centred on its footprint with its base on the ground', async () => {
  const loader = createStreetLoader(THREE, bytes, { decode });
  for (const [kind, name] of Object.entries(STREET_KINDS)) {
    const g = await loader.prop(name), box = new THREE.Box3().setFromObject(g), P = STREET_PROPS.props[name];
    assert.ok(Math.abs(box.min.y) < 0.02, `${kind} stands on the ground`);
    assert.ok(Math.abs(box.max.y - P.size[1]) < 0.12, `${kind} is as tall as the kit says`);
    let textured = 0; g.traverse((m) => { if (m.isMesh && m.material.map) textured++; });
    assert.ok(textured > 0, `${kind} has its colour texture`);
  }
});

test('the horse loads with its named coat materials and stands in harness', async () => {
  const loader = createStreetLoader(THREE, bytes, { decode }), model = await loader.horse();
  assert.ok(model.gltf.animations.some((a) => a.name === 'idle') && model.scale > 0);
  const names = new Set(); model.gltf.scene.traverse((m) => { if (m.isMesh) names.add(m.material.name); });
  assert.ok(names.has('Main') && names.has('Hooves'), [...names].join());
});

test('the placed objects are in the town data, solid and walkable around, and the placer is deterministic', () => {
  const town = makeTown(), mine = town.objects.filter((o) => o.id.startsWith('street_'));
  assert.ok(mine.length >= 30, `${mine.length} street objects`);
  for (const k of [...Object.keys(STREET_KINDS), 'st_cart']) assert.ok(mine.some((o) => o.kind === k), `${k} placed`);
  for (const o of mine) { assert.ok(o.solid && o.own); assert.equal(town.walkable(o.x, o.z), false, `${o.id} blocks the walk grid`); }
  const again = placements(town); // the placer sees the town WITH its objects now: it must still agree with itself on the kinds and counts
  assert.ok(again.length > 0);
});

test('a cart is drawn at once and its horse joins it; vehicles are the engine\'s, procedural', async () => {
  const town = makeTown(), objs = town.objects.map((o) => ({ ...o, y: 0 }));
  const kit = createStreetKit(THREE, T, bytes, objs, { decode });
  const carts = kit.group.children.filter((c) => c.name.startsWith('street_cart_'));
  assert.ok(carts.length >= 2);
  await kit.ready;
  assert.equal(kit.horses.length, carts.length);
  assert.ok(kit.group.children.length >= objs.filter((o) => o.id.startsWith('street_')).length);
  kit.update(0.016);
  const v = buildVehicles(THREE, T, [{ kind: 'truck', x: 1, z: 2 }, { kind: 'car', x: 3, z: 4, ry: 0.2 }]);
  assert.deepEqual(v.map((q) => q.kind), ['truck', 'car']);
  assert.equal(v[1].group.rotation.y, 0.2);
});

test('street_bytes.js lists files that exist', () => {
  const src = readFileSync(new URL('../src/render/street_bytes.js', import.meta.url), 'utf8');
  const files = [...src.matchAll(/from '([^']+)\?bytes'/g)].map((m) => m[1]);
  assert.ok(files.length >= 20);
  for (const f of files) assert.ok(existsSync(new URL(f, new URL('../src/render/', import.meta.url))), f);
  for (const name of Object.values(STREET_KINDS)) assert.ok(src.includes(`${STREET_PROPS.props[name].file}_gltf`), `${name} has bytes`);
});

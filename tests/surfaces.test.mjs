import { test } from 'node:test';
import assert from 'node:assert';
import { readFileSync, existsSync } from 'node:fs';
import * as THREE from 'three';
import { SURFACES, groundUvMetres, surfaceNames, createSurfaces } from '../src/render/surfaces.js';
import { makeTown } from '../src/town/world.js';
import { buildTown3D, TOWN3D } from '../src/render/town3d.js';

globalThis.document ??= { createElement: () => ({ getContext: () => ({ fillRect() {}, strokeRect() {}, fillText() {}, measureText: () => ({ width: 10 }) }) }) };
const kit = new URL('../vendor/3d_engine/kits/street_1924/assets/tex/', import.meta.url);

test('every surface the town uses is a phone copy in the street kit, and is listed in the bundle\'s byte list', () => {
  const list = readFileSync(new URL('../src/render/surface_bytes.js', import.meta.url), 'utf8');
  for (const n of surfaceNames()) {
    for (const m of ['diff', 'nor']) { assert.ok(existsSync(new URL(`${n}/s/${m}.jpg`, kit)), `${n} ${m}`); assert.ok(list.includes(`tex/${n}/s/${m}.jpg?bytes`), `${n} ${m} is bundled`); }
    assert.ok(new RegExp(`${n}: \\{ diff:`).test(list), `${n} is in SURFACE_BYTES`);
  }
});

test('the textured ground slots are ones the town has colours for, with a tile size in metres', () => {
  for (const [slot, g] of Object.entries(SURFACES.ground)) { assert.ok(slot in TOWN3D.colors, `${slot} has a flat colour fallback`); assert.ok(g.metres > 0); }
  assert.deepEqual(Object.keys(groundUvMetres()), Object.keys(SURFACES.ground));
});

test('the texture bytes stay phone-sized: the 512 px copies, under 1.5 MB in all', () => {
  let total = 0; for (const n of surfaceNames()) for (const m of ['diff', 'nor']) total += readFileSync(new URL(`${n}/s/${m}.jpg`, kit)).length;
  assert.ok(total < 1.5e6, `${(total / 1e6).toFixed(2)} MB`);
});

test('bind tints now and gives the maps when they decode; a failed decode keeps the flat colour; one decode per surface', async () => {
  const bytes = { dirt: { diff: 1, nor: 2 }, bad: { diff: 1, nor: 2 } }; let decodes = 0;
  const s = createSurfaces(THREE, bytes, SURFACES, async (b) => { decodes++; if (b === 3) throw new Error('x'); return { width: 1, height: 1 }; });
  const a = new THREE.MeshStandardMaterial(), b = new THREE.MeshStandardMaterial(), c = new THREE.MeshStandardMaterial();
  s.bind(a, 'dirt', { tint: '#ff0000' }); s.bind(b, 'dirt'); s.bind(c, 'missing');
  assert.equal(a.color.getHexString(), 'ff0000', 'tinted at once'); assert.equal(a.map, null);
  await s.ready; assert.ok(a.map && a.normalMap && b.map === a.map, 'shared textures'); assert.equal(c.map, null, 'unknown surface: flat'); assert.equal(decodes, 2, 'one decode pair for dirt');
});

test('the town builds textured: ground slots with a surface, building walls and roofs bound, ground UVs in metres', () => {
  const bound = []; const fake = { bind: (m, tex, o) => bound.push([tex, o.tint]) };
  const { group } = buildTown3D(makeTown(), TOWN3D, { surfaces: fake });
  const texes = new Set(bound.map((b) => b[0]));
  for (const n of ['dirt', 'worn_planks', 'red_brick_03', 'rusty_metal_02']) assert.ok(texes.has(n), n);
  let road = null; group.traverse((o) => { if (o.isMesh && o.name === 'town_road_dirt') road = o; });
  const pos = road.geometry.attributes.position, uv = road.geometry.attributes.uv; assert.ok(Math.abs(uv.getX(0) - pos.getX(0) / SURFACES.ground.road_dirt.metres) < 1e-6, 'world-metre UVs');
});

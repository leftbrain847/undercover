import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readFileSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as THREE from 'three';
import { BUILD, buildSplit } from '../scripts/build.mjs';
import { CHOICE, pick, start, stoppedBefore } from '../src/gpu/choose.js';
import { KINDS, kindsOf, uniformsOf } from '../src/gpu/registry.js';
import { PORTS } from '../src/gpu/ports/index.js';
import { weave, fitGeometry, TOGETHER } from '../src/gpu/geometry.js';
import { packed } from '../src/gpu/values.js';
import { createGuard, backToNormal, STOP } from '../src/gpu/stop.js';
import { quadsUnder } from '../src/gpu/points.js';
import { createFrames, createSpeedLine, speedText, SPEED_LINE } from '../src/render/speed_line.js';
import { ASH, ashed } from '../src/render/ash.js';
import { weathered } from '../vendor/3d_engine/weather.js';
import { litByAir, litByMap, roomLight } from '../vendor/3d_engine/room_light.js';
import { sewnMaterial } from '../vendor/3d_engine/garments.js';
import { garmentMaterial } from '../vendor/3d_engine/gear.js';
import { skinMaterial } from '../vendor/3d_engine/figures.js';
import { createDaySky, DAY_LIGHT } from '../vendor/3d_engine/day_light.js';
import { motesEmitter } from '../vendor/3d_engine/motes.js';
import { flame } from '../vendor/3d_engine/flame.js';
import { liquidMaterial, liquidEdgeMaterial } from '../vendor/3d_engine/liquid.js';

const root = fileURLToPath(new URL('..', import.meta.url));

test('which renderer: WebGPU only with the switch in the address and a browser that has it', () => {
  assert.equal(pick('', {}), 'webgl'); assert.equal(pick('#uat', {}), 'webgl'); assert.equal(pick('#at=kitchen', {}), 'webgl'); assert.equal(pick('#webgpu', undefined), 'webgl');
  assert.equal(pick('#webgpu', {}), 'webgpu'); assert.equal(pick('#uat&webgpu', {}), 'webgpu'); assert.equal(pick('#stats&webgpu=1', {}), 'webgpu'); assert.equal(pick('#nowebgpu', {}), 'webgl');
});

test('the start: one bundle only, and the normal one whenever WebGPU does not start', async () => {
  const run = async (hash, gpu, ready) => { const loads = [], warns = []; const load = async (f) => { loads.push(f); return { ready }; }, got = await start({ hash, gpu, main: 'main.js', second: 'gpu.js', load, warn: (...a) => warns.push(a) }); return { got, loads, warns: warns.length }; };
  const good = async () => async () => {};
  assert.deepEqual(await run('', {}, good), { got: 'webgl', loads: ['main.js'], warns: 0 }, 'the normal page never asks for the second bundle');
  assert.deepEqual(await run('#webgpu', {}, good), { got: 'webgpu', loads: ['gpu.js'], warns: 0 });
  assert.deepEqual(await run('#webgpu', undefined, good), { got: 'webgl', loads: ['main.js'], warns: 1 }, 'no WebGPU here: said so');
  assert.deepEqual(await run('#webgpu', {}, async () => { throw new Error('no adapter'); }), { got: 'webgl', loads: ['gpu.js', 'main.js'], warns: 1 });
  assert.deepEqual(await run('#webgpu', {}, async () => async () => { throw new Error('lost'); }), { got: 'webgl', loads: ['gpu.js', 'main.js'], warns: 1 });
});

test('after WebGPU gave up in this tab the normal page starts, whatever the address says', async () => {
  assert.equal(pick('#webgpu', {}, true), 'webgl'); const loads = []; assert.equal(await start({ hash: '#webgpu', gpu: {}, stopped: true, main: 'main.js', second: 'gpu.js', load: async (f) => { loads.push(f); } }), 'webgl'); assert.deepEqual(loads, ['main.js']);
  const bag = new Map(), store = { getItem: (k) => bag.get(k) ?? null, setItem: (k, v) => bag.set(k, v) }; assert.equal(stoppedBefore(() => store), false); assert.equal(stoppedBefore(() => { throw new Error('blocked'); }), false);
  const page = (sessionStorage) => { const p = { shown: [], reloads: 0, address: null }; return { p, document: { createElement: () => ({ style: {} }), body: { appendChild: (e) => p.shown.push(e.textContent) } }, sessionStorage, location: { hash: '#uat&webgpu', pathname: '/x/', search: '', reload: () => p.reloads++ }, history: { replaceState: (a, b, c) => { p.address = c; } }, setTimeout: (f) => f() }; };
  const a = page(store); backToNormal('test', { win: a }); assert.deepEqual([a.p.shown, a.p.reloads, a.p.address], [[STOP.text], 1, null]); assert.equal(stoppedBefore(() => store), true); assert.ok(CHOICE.stopped);
  const b = page({ getItem: () => null, setItem() { throw new Error('full'); } }); backToNormal('test', { win: b }); assert.equal(b.p.reloads, 1); assert.ok(!new URLSearchParams(b.p.address.split('#')[1]).has('webgpu'), 'nothing to remember it with: the switch is taken out, so it cannot go round in circles');
});

test('giving up: the graphics gone, or pictures that keep failing; one that fails is not the end', () => {
  let t = 0; const run = () => { const why = []; return { why, g: createGuard((w) => why.push(w), STOP, () => t) }; }; let q = run(); q.g.lost('gone'); q.g.lost('again'); assert.deepEqual(q.why, ['gone']);
  q = run(); for (let i = 0; i < 20; i++) { t += STOP.windowMs; q.g.fail(new Error('now and then')); } assert.deepEqual(q.why, []); for (let i = 0; i < STOP.failures; i++) q.g.fail(new Error('createBuffer failed')); assert.deepEqual(q.why, ['createBuffer failed']);
  q = run(); for (let i = 0; i < STOP.errors - 1; i++) q.g.error(new Error('x')); assert.deepEqual(q.why, []); q.g.error(new Error('x')); assert.equal(q.why.length, 1);
});

test('build: the second bundle is there, in its own folder, and the page does not ask for it at the start', async () => {
  const out = mkdtempSync(join(tmpdir(), 'gpu-')), r = await buildSplit(root, undefined, out), html = readFileSync(join(out, 'index.html'), 'utf8'), main = readdirSync(out).find((f) => /^main-/.test(f));
  assert.ok(r.second && existsSync(join(out, r.second)), r.second); assert.ok(r.second.startsWith(`./${BUILD.split.second.dir}/`));
  assert.ok(html.includes(`modulepreload" href="${main}"`), 'the normal script is asked for at once');
  for (const [tag] of html.matchAll(/<(?:link|script)[^>]*>/g)) assert.ok(!tag.includes(basename(r.second)), tag); assert.equal(html.split(basename(r.second)).length, 2, 'named once: in the choice');
  const text = (d) => readdirSync(d).filter((f) => f.endsWith('.js')).map((f) => readFileSync(join(d, f), 'utf8')).join('\n');
  assert.ok(!/requestAdapter/.test(text(out)), 'nothing of it in the normal scripts'); assert.ok(/requestAdapter/.test(text(join(out, BUILD.split.second.dir))));
  const plain = mkdtempSync(join(tmpdir(), 'gpu-none-')), n = await buildSplit(root, { ...BUILD, split: { ...BUILD.split, second: null } }, plain);
  assert.deepEqual([...r.files.keys()].sort(), [...n.files.keys()].sort(), 'both read the same assets'); assert.deepEqual([...r.streamed.keys()].sort(), [...n.streamed.keys()].sort());
  assert.ok(readdirSync(plain).includes(main), 'the normal script is the same file with and without the second bundle');
});

test('registry: each hand-written look of the game is known by its uniforms and has a port', () => {
  const V = (n) => new Uint8Array(n), light = roomLight({ probes: { n: [2, 2, 2], half: [1, 1], y: [0, 3], data: V(16), way: V(32) }, range: [1, 1] }), std = () => new THREE.MeshStandardMaterial(), kinds = (m) => kindsOf(uniformsOf(m), m.customProgramCacheKey(), !!m.isShaderMaterial, !!m.isPointsMaterial);
  const sky = createDaySky(DAY_LIGHT.dusk, {}), fire = flame('torch', { light: false }), body = fire.getObjectByName('flame_body');
  const want = [[std(), []], [weathered(std()), ['weather']], [litByAir(std(), light), ['room']], [litByMap(std(), light), ['room']], [litByAir(weathered(std()), light), ['weather', 'room']], [sewnMaterial({ sheets: [], sides: [], looks: [{}] }), ['sewn']], [garmentMaterial({}), ['gear']],
    [skinMaterial(new THREE.Texture(), null), ['skin']], [ashed(THREE, skinMaterial(new THREE.Texture(), null), 'skin', { uAshBlink: { value: 0 }, uAshTilt: { value: 0 }, uAshEyes: { value: [] } }, ASH), ['skin', 'ash']], [sky.dome.material, ['sky']], [sky.dome.children[0].material, ['points']], [motesEmitter('dust').material, ['motes']], [body.material, ['flame']], [liquidMaterial('water'), ['liquid']], [liquidEdgeMaterial('water'), ['edge']], [new THREE.ShaderMaterial(), ['unknown']]];
  for (const [m, k] of want) assert.deepEqual(kinds(m), k);
  for (const k of [...Object.keys(KINDS), 'horse_hair', 'points']) assert.equal(typeof PORTS[k], 'function', k);
  const m = weathered(std()); assert.equal(uniformsOf(m).uWeather, uniformsOf(m).uWeather, 'the live uniforms, not copies');
});

test('registry: the looks only a loaded kit makes still bring the uniform they are known by', () => {
  const src = (f) => readFileSync(join(root, 'vendor/3d_engine', f), 'utf8'); assert.ok(src('prop_sets.js').includes(`${KINDS.props}: { value`)); assert.ok(src('kits/street_1924/fine_horse.js').includes(`${KINDS.horse}: { value`)); assert.ok(src('kits/street_1924/fine_horse.js').includes("'fine_horse_hair'"));
});

test('geometry: the sewn clothes fit into eight vertex buffers, with the same numbers', () => {
  assert.deepEqual([...weave([new Int16Array([1, 2, 3, 4]), new Int16Array([5, 6])], [2, 1])], [1, 2, 5, 3, 4, 6]);
  const g = new THREE.BufferGeometry(), F = (n) => new THREE.BufferAttribute(Float32Array.from({ length: n * 3 }, (_, i) => i), n), S = () => new THREE.BufferAttribute(Int16Array.from({ length: 12 }, (_, i) => i * 1000), 4, true);
  for (const [k, a] of Object.entries({ position: F(3), normal: F(3), uv: F(2), jointAt: F(4), skinIndex: F(4), skinWeight: F(4), gtan: S(), gpart: F(4), gshape0: S(), gshape1: S(), gshape2: S() })) g.setAttribute(k, a);
  const was = { u: g.attributes.uv.getY(2), s: g.attributes.gshape1.getZ(1) }; fitGeometry(g); const buffers = new Set(Object.entries(g.attributes).map(([, a]) => a.data ?? a)); assert.ok(buffers.size <= 8, `${buffers.size}`);
  assert.equal(g.attributes.uv.getY(2), was.u); assert.equal(g.attributes.gshape1.getZ(1), was.s); assert.equal(g.attributes.tangent, g.attributes.gtan); assert.ok(TOGETHER.length);
  const plain = new THREE.BoxGeometry(), keep = plain.attributes.uv; fitGeometry(plain); assert.equal(plain.attributes.uv, keep, 'other meshes are left alone');
});

test('values: a material\'s lists in one buffer, four numbers an entry', () => {
  const m = new THREE.MeshStandardMaterial(); m.onBeforeCompile = (s) => { s.uniforms.a = { value: [new THREE.Color(1, 0, 0.5)] }; s.uniforms.b = { value: [2, 3] }; s.uniforms.c = { value: [new THREE.Vector4(4, 5, 6, 7)] }; };
  assert.deepEqual([...packed(m, ['a', 'b', 'c'])], [1, 0, 0.5, 0, 2, 0, 0, 0, 3, 0, 0, 0, 4, 5, 6, 7]);
});

test('points: a cloud is drawn as squares that follow its own buffers', () => {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(30), 3)); const p = new THREE.Points(g, new THREE.PointsMaterial()), top = new THREE.Group(); top.add(p); quadsUnder(top); quadsUnder(top);
  assert.equal(p.children.length, 1); const q = p.children[0]; assert.equal(q.geometry.attributes.center.array, g.attributes.position.array); assert.equal(p.layers.mask, 0); g.attributes.position.needsUpdate = true; assert.equal(q.geometry.attributes.center.version, g.attributes.position.version);
  g.setDrawRange(0, 4); q.onBeforeRender(); assert.equal(q.geometry.instanceCount, 4);
});

test('speed line: only when asked for, the last five seconds, in both versions', () => {
  const doc = { createElement: () => ({ style: {} }) }, parent = { appendChild() {} }, gl = { getPixelRatio: () => 2 }; assert.equal(createSpeedLine({ hash: '', renderer: gl, parent, doc }), null); assert.equal(createSpeedLine({ hash: '#uat', renderer: gl, parent, doc }), null);
  const F = createFrames(); F.add(400); for (let i = 0; i < 400; i++) F.add(16); assert.equal(F.worst(), 16, 'the slow one is long past'); assert.ok(Math.abs(F.average() - 16) < 1e-9); assert.ok(F.n * 16 >= SPEED_LINE.windowMs);
  const l = createSpeedLine({ hash: '#stats', renderer: gl, parent, doc }); l.started(12340); l.started(99999); l.frame(20, 1000); assert.match(l.el.textContent, /^WebGL2 · start 12\.3 s\n20\.0 ms a picture · worst 20 ms · x2$/);
  const g = createSpeedLine({ hash: '#webgpu', renderer: { ...gl, isWebGPURenderer: true }, parent, doc }); g.frame(20, 1000); assert.match(g.el.textContent, /^WebGPU · start …/); assert.match(l.el.style.cssText, /pointer-events:none/); assert.equal(speedText({ name: 'a', start: null, average: 0, worst: 0, ratio: 1 }), 'a · start …\nmeasuring · x1');
});

test('packed pictures: where each size lies in the buffer, whole rows of 256 bytes, and which pictures WebGPU can take', async () => {
  // pack.js names the engine's file with ?own for the build; its rules are checked here through the engine's plan
  const src = readFileSync(join(root, 'src/gpu/pack.js'), 'utf8'), dir = mkdtempSync(join(tmpdir(), 'pack-')), { build } = await import('esbuild'); assert.ok(src.includes('pack_textures.js?own'));
  await build({ entryPoints: [join(root, 'src/gpu/pack.js')], bundle: true, format: 'esm', outfile: join(dir, 'pack.mjs'), logLevel: 'silent', nodePaths: [join(root, 'node_modules')], plugins: [{ name: 'own', setup(b) { b.onResolve({ filter: /\?own$/ }, (a) => ({ path: join(a.resolveDir, a.path.slice(0, -4)) })); } }] });
  const { layout, packable, packPlan } = await import(join(dir, 'pack.mjs')), L = layout(1024, 512); assert.equal(L.list.length, packPlan(1024, 512).length); let end = 0;
  for (const l of L.list) { assert.equal(l.at, end, 'no gaps, nothing on top of another'); assert.equal(l.stride % 256, 0); assert.ok(l.stride >= l.bw * 16); end += l.stride * l.bh; } assert.equal(L.bytes, end); assert.equal(layout(256, 256, false).list.length, 1);
  const pic = (w, h, o = {}) => Object.assign(new THREE.Texture({ width: w, height: h, close() {} }), o); assert.ok(packable(pic(512, 512))); assert.ok(!packable(pic(510, 512)), 'whole blocks only'); assert.ok(!packable(pic(64, 64))); assert.ok(!packable(pic(512, 512, { isCompressedTexture: true })));
});

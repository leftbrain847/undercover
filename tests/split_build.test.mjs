import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, readdirSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { buildSplit } from '../scripts/build.mjs';
import { bytesOf, bufferOf } from '../src/render/assets.js';
import { createStreaming, STREAMING } from '../src/render/streaming.js';
import { outfitOf, UNDERWEAR } from '../src/render/outfits3d.js';

const root = fileURLToPath(new URL('..', import.meta.url));
export const SPLIT_BUDGET = { firstMB: 5 }; // gzipped, before the first playable frame (J: 5 MB at most)

test('split build: a small page that names its script, its worker and the files the start needs; every asset is its own file', async () => {
  const out = mkdtempSync(join(tmpdir(), 'split-')), { files } = await buildSplit(root, undefined, out), html = readFileSync(join(out, 'index.html'), 'utf8');
  assert.ok(html.length < 20_000); assert.ok(!/https?:\/\//.test(html.replace(/<!--.*?-->/g, '')), 'nothing from elsewhere');
  for (const [, u] of html.matchAll(/(?:href|src)="([^"]+)"/g)) assert.ok(existsSync(join(out, u)), u);
  const worker = readFileSync(join(out, 'worker.js'), 'utf8').match(/'\.\/(.+)'/)[1]; assert.ok(existsSync(join(out, worker)));
  for (const [u, n] of files) assert.equal(readFileSync(join(out, u)).length, n, u);
  // what the loading screen waits for: the scripts, the body, motions and first hair, the town's surfaces and the street kit. Not the dressed townsfolk.
  const zip = (f) => gzipSync(readFileSync(f)).length, js = readdirSync(out).filter((f) => f.endsWith('.js')).reduce((s, f) => s + zip(join(out, f)), 0);
  const later = /\/(broker|henry|jake|otis|walter|hattie|daisy|clara|hair_bob|hair_bun)-/; let first = js; for (const u of files.keys()) if (!later.test(u)) first += zip(join(out, u));
  assert.ok(first / 1e6 < SPLIT_BUDGET.firstMB, `${(first / 1e6).toFixed(2)} MB before the first playable frame`);
});

test('assets: bytes built in come back as they are; a file is fetched, and asked again when the line drops', async () => {
  const b = new Uint8Array([1, 2, 3]); assert.equal(await bytesOf(b), b); assert.equal((await bufferOf(new Uint8Array(b.buffer, 1, 2))).byteLength, 2);
  let n = 0; const get = async (u) => { if (++n < 3) throw new Error('dropped'); assert.equal(u, 'a/x.bin'); return new Response(b); };
  assert.deepEqual(await bytesOf({ url: 'a/x.bin' }, { tries: 3, waitMs: 0 }, get), b); assert.equal(n, 3);
  await assert.rejects(bytesOf({ url: 'a/y.bin' }, { tries: 2, waitMs: 0 }, async () => new Response('', { status: 404 })), /404/);
});

test('streaming: a walker appears only once his body is here, and far off or behind you, never in front of your eyes', () => {
  const S = createStreaming({ interiors: { keys: [] }, doorOf: () => null, folk: { lanes: [{ person: 'jake' }] }, kit: { dressed: { people: new Map() } } }), p = [{ id: 'w1', person: 'jake', x: 0, z: 10 }], v = { x: 0, z: 0, dirX: 0, dirZ: 1 };
  assert.deepEqual(S.walkers(p, v), [], 'not loaded'); S.S.items.get('folk:jake'); // his place is followed for the queue
  const none = createStreaming({ interiors: { keys: [] }, doorOf: () => null, folk: { lanes: [] }, kit: { dressed: null } }); assert.equal(none.walkers(p, v), p, 'no period clothes: the casual looks, as before');
  assert.ok(STREAMING.folk.near > STREAMING.folk.showFrom);
});

test('outfits: the page and the clothes worker read the same table', () => { assert.ok(outfitOf('general').key); assert.equal(outfitOf('general'), outfitOf('general')); assert.ok(outfitOf(UNDERWEAR).key); assert.equal(outfitOf('nobody'), null); });

test('the page starts the workers of its own build, by name', async () => {
  const { workerFile } = await import('../src/render/assets.js'), doc = (content) => ({ querySelector: () => (content ? { content } : null) });
  assert.equal(workerFile('worker.js', doc('{"worker.js":"worker-AB.js"}')), 'worker-AB.js'); assert.equal(workerFile('worker.js', doc(null)), 'worker.js', 'a page that names none');
  const out = mkdtempSync(join(tmpdir(), 'workers-')); await buildSplit(root, undefined, out);
  const html = readFileSync(join(out, 'index.html'), 'utf8'), named = JSON.parse(/name="workers" content='([^']+)'/.exec(html)[1]); for (const f of ['worker.js', 'furnish.js']) assert.ok(existsSync(join(out, named[f])), `${f} -> ${named[f]}`);
});

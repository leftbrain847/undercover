#!/usr/bin/env node
// Build lane UC's gallery with 3D_engine's shared viewer (tools/gallery there): node scripts/gallery.mjs ../3d_engine <folder outside the repo> [--only=a,b] [--views=30,200]
// The list (tools/gallery/list.js) is bundled into one module with its files beside it; three.js and the viewer are the engine's own.
import { build } from 'esbuild';
import { cpSync, mkdirSync, readFileSync, readdirSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { join, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { BUILD, filesPlugin } from './build.mjs';

const [engine, out, ...rest] = process.argv.slice(2); if (!engine || !out) { console.error('usage: node scripts/gallery.mjs ../3d_engine <out> [--only=a,b] [--views=30,200]'); process.exit(2); }
const root = resolve(new URL('..', import.meta.url).pathname), work = join(tmpdir(), 'uc_gallery'); rmSync(work, { recursive: true, force: true }); mkdirSync(join(work, 'tools'), { recursive: true }); cpSync(join(engine, 'tools/gallery'), join(work, 'tools/gallery'), { recursive: true }); symlinkSync(resolve(engine, 'node_modules'), join(work, 'node_modules'));
await build({ entryPoints: [join(root, 'tools/gallery/list.js')], bundle: true, format: 'esm', minify: true, outfile: join(work, 'tools/gallery/lists/undercover.js'), external: ['three', 'three/*'], define: BUILD.define, target: ['es2022', 'safari16'], logLevel: 'warning', plugins: [filesPlugin(work, BUILD.split, new Map(), new Map())] });
const flag = (k) => rest.find((a) => a.startsWith(`--${k}=`))?.split('=')[1], args = ['--list', join(work, 'tools/gallery/lists/undercover.js'), '--title', '0.0.08 Undercover', '--sum', 'Every room, building and piece from the UC lane. Tap one, turn it with a finger, pinch to zoom.', '--out', resolve(out)];
for (const k of ['only', 'views']) if (flag(k)) args.push(`--${k}`, flag(k)); const code = spawnSync('node', [join(work, 'tools/gallery/build.mjs'), ...args], { stdio: 'inherit' }).status ?? 1; if (code) process.exit(code);

// few enough files to publish by hand: one script, one sheet of small pictures, one file of the rooms' light settings; every surface and light is its own picture under a short name, asked for when a room that needs it is opened
const from = resolve(out), to = `${from}_packed`, html = readFileSync(join(from, 'index.html'), 'utf8'), ids = JSON.parse(html.match(/const thumbs = (\[.*?\])/)[1]), where = {}, notes = {}; let n = 0; rmSync(to, { recursive: true, force: true }); mkdirSync(join(to, 'f'), { recursive: true });
for (const d of ['a', 'r']) for (const f of readdirSync(join(from, d))) { if (f.endsWith('.json')) { notes[`${d}/${f}`] = JSON.parse(readFileSync(join(from, d, f), 'utf8')); continue; } const short = `f/${n++}${f.slice(f.lastIndexOf('.'))}`; where[`${d}/${f}`] = short; cpSync(join(from, d, f), join(to, short)); } writeFileSync(join(to, 'lights.json'), JSON.stringify(notes));
const COLS = 16, rows = Math.ceil(ids.length / COLS), r = spawnSync('montage', [...ids.map((i) => join(from, 'thumbs', `${i}.webp`)), '-tile', `${COLS}x${rows}`, '-geometry', '240x240+0+0', '-quality', '82', join(to, 'sheet.webp')]); if (r.status) throw new Error(`montage: ${r.stderr}`);
writeFileSync(join(work, 'page.js'), `import { openGallery } from './tools/gallery/viewer.js'; import { items } from './tools/gallery/lists/undercover.js';
const ids = ${JSON.stringify(ids)}, where = ${JSON.stringify(where)}, get = window.fetch.bind(window); let notes = null; // the rooms' files under their published names
window.fetch = async (u, o) => { if (where[u]) return get(where[u], o); if (typeof u === 'string' && /^[ar]\\/.*json$/.test(u)) { notes ??= get('lights.json').then((q) => q.json()); return new Response(JSON.stringify((await notes)[u])); } return get(u, o); };
openGallery({ items, thumb: (i) => ids.includes(i) ? 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7' : null });
for (const b of document.querySelectorAll('button.item')) { const k = ids.indexOf(b.dataset.id), im = b.querySelector('img'); if (im && k >= 0) Object.assign(im.style, { backgroundImage: 'url(sheet.webp)', backgroundSize: '${COLS}00% ${rows}00%', backgroundPosition: (k % ${COLS}) / ${COLS - 1} * 100 + '% ' + Math.floor(k / ${COLS}) / ${Math.max(1, rows - 1)} * 100 + '%' }); }`);
await build({ entryPoints: [join(work, 'page.js')], bundle: true, format: 'esm', minify: true, outfile: join(to, 'page.js'), target: ['es2022', 'safari16'], legalComments: 'inline', logLevel: 'error' });
writeFileSync(join(to, 'index.html'), html.replace(/<link rel="stylesheet"[^>]*>/, () => `<style>${readFileSync(join(work, 'tools/gallery/viewer.css'), 'utf8')}</style>`).replace(/<script type="importmap">.*?<\/script>/s, '').replace(/<script type="module">.*?<\/script>/s, '<script type="module" src="page.js"></script>'));
console.log(`packed: ${n + 4} files in ${to}`);

#!/usr/bin/env node
// Build the game as ONE self-contained HTML file: three.js and all game code bundled inline, no CDN, no external
// files, so the day snapshot passes the sprint site check. Output: dist/undercover.html (not committed; snapshot it).
//   node scripts/build.mjs            -> dist/undercover.html
//   node scripts/build.mjs --split    -> dist/split/ (index.html, the game's script, the clothes worker and every asset as its own
//                                        file, asked for when it is needed: src/render/assets.js; serve the folder over http)
import { build as esbuild } from 'esbuild';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

// `import x from './file.bin?bytes'`: the file's bytes inlined as a Uint8Array (bodies, motions, skins)
const bytesPlugin = {
  name: 'bytes',
  setup(b) {
    b.onResolve({ filter: /\?bytes$/ }, (a) => ({ path: join(a.resolveDir, a.path.replace(/\?bytes$/, '')), namespace: 'bytes' }));
    b.onLoad({ filter: /.*/, namespace: 'bytes' }, (a) => (BUILD.oneFileWithout.some((r) => r.test(a.path)) ? { contents: 'export default null;', loader: 'js' } : { contents: readFileSync(a.path), loader: 'binary' }));
  },
};

// the same import in the split build: the file is copied beside the page under a name with its hash, and the import is { url, bytes }
export const filesPlugin = (out, S, seen, streamed) => ({
  name: 'files',
  setup(b) {
    b.onResolve({ filter: /\?bytes$/ }, (a) => ({ path: join(a.resolveDir, a.path.replace(/\?bytes$/, '')), namespace: 'file-url' }));
    b.onLoad({ filter: /.*/, namespace: 'file-url' }, (a) => {
      const body = readFileSync(a.path), dot = basename(a.path).indexOf('.'), name = basename(a.path), ext = name.slice(name.lastIndexOf('.')), late = S.streamed.some((r) => r.test(a.path)), dir = late ? S.later : S.assets, list = late ? streamed : seen;
      const url = `${dir}/${name.slice(0, dot)}-${createHash('sha256').update(body).digest('hex').slice(0, 10)}${ext === '.gltf' ? '.json' : ext}`; // .json: hosts compress it
      if (!list.has(url)) { list.set(url, body.length); mkdirSync(join(out, dir), { recursive: true }); writeFileSync(join(out, url), body); }
      return { contents: `export default ${JSON.stringify({ url, bytes: body.length })};`, loader: 'js' };
    });
  },
});

export const BUILD = {
  entry: 'src/render/main.js',
  template: 'src/page/index.html',
  out: 'dist/undercover.html',
  marker: '<!-- BUNDLE -->',
  oneFileWithout: [/\/clothes\/\w+_near\.bin$/, /\/clothes\/\w+_[ab]\.webp$/, /\/street_1924\/base\/assets\//, /\/animals\/fine_horse\//, /\/people\/assets\/(clerk|dandy)\./], // left out of the one-file page, which has to be downloaded whole: the sewn clothes' near level (the middle one shows), the baked furniture (the drawn furniture stays) and the detailed horse (the plain one stays)
  target: ['es2020', 'safari15'],
  // the engine's 1924 kit names its preset folder from import.meta.url, which an inlined page has not got (the game uses no presets)
  define: { 'import.meta.url': '"file:///undercover/"' },
  split: { out: 'dist/split', assets: 'a', later: 'r', streamed: [/\/street_1924\/rooms\//, /\/data\/light\//, /\/kits\/1924\/clothes\//, /\/street_1924\/base\//, /\/animals\/fine_horse\//, /\/people\/assets\/(clerk|dandy)\./], worker: 'src/render/gear.worker.js', furnish: 'src/render/furnish.worker.js', // the page's own files; assets/ in it
    first: [/^body-/, /^motions-/, /^skin_/, /^hair_crop-/], // what the loading screen waits for longest: asked for with the page itself
    second: { dir: 'g', entry: 'src/gpu/boot.js', three: 'src/gpu/three.js', pack: 'src/gpu/pack.js', choose: 'src/gpu/choose.js' } }, // the WebGPU version of the scripts (docs/decisions/webgpu.md): only fetched with #webgpu in the address
};

// In the WebGPU scripts `three` means the game's WebGPU stand-in for it (src/gpu/three.js); `three/webgpu` and `three/tsl` stay themselves
const gpuPlugin = (root, S) => ({ name: 'three-gpu', setup(b) { b.onResolve({ filter: /^three$/ }, () => ({ path: join(root, S.three) }));
  b.onResolve({ filter: /\/pack_textures\.js(\?own)?$/ }, (a) => (a.path.endsWith('?own') ? { path: join(a.resolveDir, a.path.slice(0, -4)) } : { path: join(root, S.pack) })); } }); // the engine's packer is WebGL's: ours stands in for it, and reads its rules

/** Bundle the entry and inline it into the template. Returns the HTML text. */
export async function buildPage(root, C = BUILD) {
  const res = await esbuild({
    entryPoints: [join(root, C.entry)], bundle: true, define: C.define, format: 'iife', minify: true, write: false,
    target: C.target, legalComments: 'inline', logLevel: 'silent', plugins: [bytesPlugin],
  });
  // a literal "</script" inside the bundle would end the inline <script> early
  const js = res.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
  const tpl = readFileSync(join(root, C.template), 'utf8');
  if (!tpl.includes(C.marker)) throw new Error(`template has no ${C.marker}`);
  return tpl.replace(C.marker, () => `<script>${js}</script>`);
}

/** Write the split build into a folder. Returns { out, files: Map(url -> bytes), streamed: the same for what only comes as you near a room }. */
export async function buildSplit(root, C = BUILD, out = join(root, C.split.out)) {
  const S = C.split, seen = new Map(), streamed = new Map(); rmSync(out, { recursive: true, force: true }); mkdirSync(out, { recursive: true });
  const res = await esbuild({
    entryPoints: { main: join(root, C.entry), worker: join(root, S.worker), furnish: join(root, S.furnish) }, bundle: true, format: 'esm', splitting: true, minify: !process.env.PLAIN, outdir: out, write: true, metafile: true,
    entryNames: '[name]-[hash]', chunkNames: 'c-[hash]', target: C.target, legalComments: 'inline', logLevel: 'silent', plugins: [filesPlugin(out, S, seen, streamed)],
    define: { ...C.define, __GEAR_WORKER__: '"worker.js"', __FURNISH_WORKER__: '"furnish.js"' },
  });
  const made = Object.entries(res.metafile.outputs).map(([f, o]) => ({ f: basename(f), entry: o.entryPoint, needs: o.imports.map((i) => basename(i.path)) }));
  const main = made.find((m) => m.entry?.endsWith('main.js')), worker = made.find((m) => m.entry?.endsWith('gear.worker.js')), furnish = made.find((m) => m.entry?.endsWith('furnish.worker.js'));
  writeFileSync(join(out, 'furnish.js'), `import './${furnish.f}';\n`);
  writeFileSync(join(out, 'worker.js'), `import './${worker.f}';\n`); // a name the page's script can know before its hash exists
  const second = S.second ? await buildSecond(root, C, out, seen, streamed) : null;
  const tpl = readFileSync(join(root, C.template), 'utf8'), first = [...seen.keys()].filter((u) => S.first.some((r) => r.test(basename(u))));
  const head = [`<meta name="workers" content='${JSON.stringify({ 'worker.js': worker.f, 'furnish.js': furnish.f })}'>`, ...[...(second ? [main.f] : []), ...main.needs].map((f) => `<link rel="modulepreload" href="${f}">`), ...first.map((u) => `<link rel="preload" as="fetch" crossorigin href="${u}">`)].join('\n');
  writeFileSync(join(out, 'index.html'), tpl.replace('</head>', () => `${head}\n</head>`).replace(C.marker, () => (second ? `<script type="module">${second.start(`./${main.f}`)}</script>` : `<script type="module" src="${main.f}"></script>`)));
  return { out, files: seen, streamed, second: second?.file ?? null };
}

/** The same game on three.js's WebGPU renderer, in a folder of its own. It reads the same assets and starts the same workers. Returns { file, start(main) -> the script in the page that picks one }. */
async function buildSecond(root, C, out, seen, streamed) {
  const S = C.split, G = S.second, common = { bundle: true, format: 'esm', minify: !process.env.PLAIN, target: C.target, legalComments: 'inline', logLevel: 'silent' };
  const res = await esbuild({ ...common, entryPoints: { gpu: join(root, G.entry) }, splitting: true, outdir: join(out, G.dir), write: true, metafile: true, entryNames: '[name]-[hash]', chunkNames: 'c-[hash]', plugins: [gpuPlugin(root, G), filesPlugin(out, S, seen, streamed)],
    define: { ...C.define, __GEAR_WORKER__: '"worker.js"', __FURNISH_WORKER__: '"furnish.js"' } });
  const file = `./${G.dir}/${basename(Object.entries(res.metafile.outputs).find(([, o]) => o.entryPoint?.endsWith('boot.js'))[0])}`;
  const pick = await esbuild({ ...common, stdin: { contents: `import { start, stoppedBefore } from './${G.choose}'; start({ hash: location.hash, gpu: navigator.gpu, stopped: stoppedBefore(() => sessionStorage), main: __MAIN__, second: __SECOND__, load: (f) => import(f) });`, resolveDir: root }, write: false, define: { __MAIN__: '"@main"', __SECOND__: '"@second"' } });
  return { file, start: (main) => pick.outputFiles[0].text.trim().replace('@main', main).replace('@second', file).replace(/<\/script/gi, '<\\/script') };
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
  if (process.argv.includes('--split')) { const r = await buildSplit(root); console.log(`build: ${r.out} (${r.files.size} assets, ${r.streamed.size} for the rooms)`); process.exit(0); }
  const html = await buildPage(root);
  const out = join(root, BUILD.out);
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, html);
  console.log(`build: ${out} (${(html.length / 1024).toFixed(0)} KB)`);
}

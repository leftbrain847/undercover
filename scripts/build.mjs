#!/usr/bin/env node
// Build the game as ONE self-contained HTML file: three.js and all game code bundled inline, no CDN, no external
// files, so the day snapshot passes the sprint site check. Output: dist/undercover.html (not committed; snapshot it).
//   node scripts/build.mjs            -> dist/undercover.html
import { build as esbuild } from 'esbuild';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

// `import x from './file.bin?bytes'`: the file's bytes inlined as a Uint8Array (bodies, motions, skins)
const bytesPlugin = {
  name: 'bytes',
  setup(b) {
    b.onResolve({ filter: /\?bytes$/ }, (a) => ({ path: join(a.resolveDir, a.path.replace(/\?bytes$/, '')), namespace: 'bytes' }));
    b.onLoad({ filter: /.*/, namespace: 'bytes' }, (a) => ({ contents: readFileSync(a.path), loader: 'binary' }));
  },
};

export const BUILD = {
  entry: 'src/render/main.js',
  template: 'src/page/index.html',
  out: 'dist/undercover.html',
  marker: '<!-- BUNDLE -->',
  target: ['es2020', 'safari15'],
  // the engine's 1924 kit names its preset folder from import.meta.url, which an inlined page has not got (the game uses no presets)
  define: { 'import.meta.url': '"file:///undercover/"' },
};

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

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
  const html = await buildPage(root);
  const out = join(root, BUILD.out);
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, html);
  console.log(`build: ${out} (${(html.length / 1024).toFixed(0)} KB)`);
}

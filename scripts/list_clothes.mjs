#!/usr/bin/env node
// Writes src/render/clothes_bytes.js: the sewn clothes' files (3D_engine kits/1924/clothes) as assets, for the garments the game wears
// (src/render/sewn.js). Run after re-vendoring: node scripts/list_clothes.mjs
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { WORN } from '../src/render/sewn.js';
const dir = new URL('../vendor/3d_engine/kits/1924/clothes/', import.meta.url), doc = JSON.parse(readFileSync(new URL('clothes.json', dir), 'utf8')).garments;
export function clothesFiles() {
  const wear = [...new Set(WORN.flatMap((s) => s.wear))], all = readdirSync(dir);
  return ['clothes.json', ...wear.flatMap((n) => [`${n}.bin`, `${n}_near.bin`]), ...[...new Set(wear.map((n) => doc[n].sheet))].flatMap((s) => ['a', 'b'].flatMap((m) => [`${s}_${m}_far.webp`, `${s}_${m}.webp`]))].filter((f) => all.includes(f)).sort();
}
export function clothesModule(files = clothesFiles()) {
  const id = (f) => f.replace(/\W/g, '_');
  return `// The sewn clothes' files as assets (assets.js), written by scripts/list_clothes.mjs. Bundle only. The one-file page has no near level (null).\n${files.map((f) => `import ${id(f)} from '../../vendor/3d_engine/kits/1924/clothes/${f}?bytes';`).join('\n')}\nexport const CLOTHES_BYTES = {\n${files.map((f) => `  '${f}': ${id(f)},`).join('\n')}\n};\n`;
}
if (process.argv[1]?.endsWith('list_clothes.mjs')) writeFileSync(new URL('../src/render/clothes_bytes.js', import.meta.url), clothesModule());

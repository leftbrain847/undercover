#!/usr/bin/env node
// Writes src/render/baked_bytes.js: the files of the baked furniture sets the rooms use (src/render/baked.js), as assets. Run after changing which sets are used: node scripts/list_baked.mjs
import { writeFileSync } from 'node:fs';
import { bakedAssets } from '../src/render/baked.js';
export function bakedModule(sets = bakedAssets()) {
  const files = sets.flatMap((s) => [`${s}.glb`, ...['color', 'normal', 'orm'].map((m) => `${s}_${m}.s.webp`)].map((f) => [s, f])), id = (f) => f.replace(/\W/g, '_');
  return `// The baked furniture's files as assets (assets.js), written by scripts/list_baked.mjs. Bundle only. The one-file page has none of them (null).\n${files.map(([s, f]) => `import ${id(f)} from '../../vendor/3d_engine/kits/street_1924/base/assets/${s}/${f}?bytes';`).join('\n')}\nexport const BAKED_BYTES = {\n${files.map(([, f]) => `  '${f}': ${id(f)},`).join('\n')}\n};\n`;
}
if (process.argv[1]?.endsWith('list_baked.mjs')) writeFileSync(new URL('../src/render/baked_bytes.js', import.meta.url), bakedModule());

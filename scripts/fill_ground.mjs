#!/usr/bin/env node
// Fill every empty ground cell inside the town wall with an open 'yard' lot, so nothing the player sees as ground is an
// invisible wall. The engine's walk grid blocks any cell that no road, sidewalk or open lot owns, but the renderer draws
// those cells as plain ground. Repeatable: it removes the lots it made earlier (ids `fill_N`) and plans again.
//   node scripts/fill_ground.mjs          rewrites data/town_spec.json
//   node scripts/fill_ground.mjs --check  exits 1 if any empty cell is left (CI-friendly, writes nothing)
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { ensureEngine } from '../src/town/engine.js';
import { planTown } from '../vendor/3d_engine/town_plan.js';

export const FILL = { idPrefix: 'fill_', use: 'yard', file: new URL('../data/town_spec.json', import.meta.url) };

/** Empty cells strictly inside the perimeter wall's box: [[x, z]]. Pure given a plan. */
export function emptyCells(plan, spec) {
  const pts = spec.walls.find((w) => w.kind === 'perimeter').points, xs = pts.map((p) => p[0]), zs = pts.map((p) => p[1]);
  const x0 = Math.min(...xs) + 1, x1 = Math.max(...xs) - 1, z0 = Math.min(...zs) + 1, z1 = Math.max(...zs) - 1, G = plan.grid, out = [];
  for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) if (plan.tiles[z * G.w + x] === 'empty') out.push([x, z]);
  return out;
}

/** Greedy rectangles over cells: widest run per row, grown downward while the same run is empty. */
export function rectsOf(cells) {
  const left = new Set(cells.map(([x, z]) => `${x},${z}`)), has = (x, z) => left.has(`${x},${z}`), rects = [];
  const sorted = [...cells].sort((a, b) => a[1] - b[1] || a[0] - b[0]);
  for (const [x, z] of sorted) {
    if (!has(x, z)) continue;
    let w = 1; while (has(x + w, z)) w++;
    let d = 1; outer: for (;;) { for (let i = 0; i < w; i++) if (!has(x + i, z + d)) break outer; d++; }
    for (let j = 0; j < d; j++) for (let i = 0; i < w; i++) left.delete(`${x + i},${z + j}`);
    rects.push({ x, z, w, d });
  }
  return rects;
}

export function fill(spec) {
  const out = { ...spec, lots: spec.lots.filter((l) => !l.id.startsWith(FILL.idPrefix)) };
  const plan = planTown(out), rects = rectsOf(emptyCells(plan, out));
  rects.forEach((r, i) => out.lots.push({ id: `${FILL.idPrefix}${i + 1}`, ...r, use: FILL.use }));
  return { spec: out, added: rects.length };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  ensureEngine();
  const spec = JSON.parse(readFileSync(FILL.file, 'utf8')), { spec: out, added } = fill(spec);
  if (process.argv.includes('--check')) {
    const left = emptyCells(planTown(spec), spec).length; console.log(`${left} empty ground cells inside the wall`); process.exit(left ? 1 : 0);
  }
  writeFileSync(FILL.file, JSON.stringify(out, null, 1) + '\n'); console.log(`fill_ground: ${added} yard lots cover the empty ground`);
}

// Puts the street kit's props into data/town.json `objects.list` (ids start `street_`): lamps, benches, bins, crates, drums, stoves
// along the sidewalks (on the building side, so the lanes down the middle stay clear) and parked horse carts at the road edge.
// Repeatable: it drops every `street_*` entry first and writes them again; `--check` fails if the file would change.
// Deterministic: a hash, never Math.random. Settings are the PLACE object below.
import { readFileSync, writeFileSync } from 'node:fs';
import { makeTown } from '../src/town/world.js';

export const PLACE = {
  // kind -> how many, the least spacing between two of the same kind (m), and how far in from the sidewalk's middle (m)
  kinds: {
    st_lamp: { n: 9, apart: 22, inset: 0.95 },
    st_bench: { n: 4, apart: 30, inset: 0.85 },
    st_trash: { n: 5, apart: 25, inset: 0.9 },
    st_crate: { n: 6, apart: 14, inset: 0.9 },
    st_drum: { n: 5, apart: 18, inset: 0.95 },
    st_stove: { n: 2, apart: 40, inset: 0.95 },
  },
  carts: { n: 3, apart: 30, inset: 1.4 }, // parked at the road's edge, along the road
  clearDoorM: 5, clearGateM: 14, clearAnyM: 2.2, // keep this far from a door, from the gate and the truck, and from any other placed thing
};
const hash = (n) => { let h = 2166136261 ^ n; h = Math.imul(h ^ (h >>> 15), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };

export function placements(town, P = PLACE) {
  const p = town.plan, cell = p.grid.cell, off = town.off;
  const key = (i, j) => `${i},${j}`;
  const side = new Set(p.sidewalks.flatMap((s) => s.cells.map(([i, j]) => key(i, j))));
  const road = new Set(p.roads.flatMap((s) => s.cells.map(([i, j]) => key(i, j))));
  const gate = town.where('convoy_stop'), doors = p.doors.map((d) => ({ x: d.x - off, z: d.z - off })); // the plan's doors are in the engine frame
  const centre = (i, j) => ({ x: (i + 0.5) * cell - off, z: (j + 0.5) * cell - off });
  const out = [], taken = [];
  const ok = (x, z, apart, kind) => town.walkable(x, z) && !doors.some((d) => Math.hypot(d.x - x, d.z - z) < P.clearDoorM) && Math.hypot(gate.x - x, gate.z - z) > P.clearGateM
    && !taken.some((t) => Math.hypot(t.x - x, t.z - z) < (t.kind === kind ? apart : P.clearAnyM));
  const add = (kind, x, z, heading) => { taken.push({ kind, x, z }); out.push({ id: `street_${kind.slice(3)}_${out.filter((o) => o.kind === kind).length + 1}`, kind, at: [+x.toFixed(2), +z.toFixed(2)], heading: +heading.toFixed(3) }); };
  const cells = [...side].map((k) => k.split(',').map(Number)).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  let seq = 0;
  for (const [kind, K] of Object.entries(P.kinds)) {
    for (let tries = 0, n = 0; n < K.n && tries < 400; tries++) {
      const [i, j] = cells[Math.floor(hash(++seq * 31 + kind.length) * cells.length)];
      // the building side: a neighbour that is neither road nor sidewalk
      const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([a, b]) => !road.has(key(i + a, j + b)) && !side.has(key(i + a, j + b)));
      if (!dirs.length) continue;
      const [a, b] = dirs[0], c = centre(i, j), x = c.x + a * K.inset, z = c.z + b * K.inset;
      if (!ok(x, z, K.apart, kind)) continue;
      add(kind, x, z, Math.atan2(-a, -b)); n++; // faces away from the wall, toward the street
    }
  }
  // parked carts: a road cell whose neighbour across is a sidewalk; the cart lies along the road
  const roadCells = [...road].map((k) => k.split(',').map(Number)).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  for (let tries = 0, n = 0; n < P.carts.n && tries < 600; tries++) {
    const [i, j] = roadCells[Math.floor(hash(++seq * 17 + 5) * roadCells.length)];
    const s = [[1, 0], [-1, 0], [0, 1], [0, -1]].find(([a, b]) => side.has(key(i + a, j + b)));
    if (!s) continue;
    const [a, b] = s, c = centre(i, j), x = c.x + a * (cell / 2 - P.carts.inset + 0.4), z = c.z + b * (cell / 2 - P.carts.inset + 0.4);
    const along = a !== 0 ? [0, 1] : [1, 0]; // the road runs along the sidewalk
    const ends = [-2.4, 0, 2.4].map((t) => [x + along[0] * t, z + along[1] * t]);
    if (!ends.every(([ex, ez]) => ok(ex, ez, P.carts.apart, 'st_cart'))) continue;
    add('st_cart', x, z, a !== 0 ? 0 : Math.PI / 2); n++;
  }
  return out;
}

if (process.argv[1] && process.argv[1].endsWith('place_street_kit.mjs')) {
  const file = new URL('../data/town.json', import.meta.url), raw = readFileSync(file, 'utf8'), d = JSON.parse(raw);
  d.objects.list = d.objects.list.filter((o) => !String(o.id ?? '').startsWith('street_'));
  writeFileSync(file, JSON.stringify(d, null, 1) + '\n'); // the town without them, so the grid is as the placer must see it
  const town = makeTown(), found = placements(town);
  d.objects.list.push(...found);
  const next = JSON.stringify(d, null, 1) + '\n';
  if (process.argv.includes('--check')) { writeFileSync(file, raw); if (next !== raw) { console.error('data/town.json street kit placements are out of date: run node scripts/place_street_kit.mjs'); process.exit(1); } console.log('street kit placements OK', found.length); }
  else { writeFileSync(file, next); console.log('placed', found.length, found.reduce((m, o) => ({ ...m, [o.kind]: (m[o.kind] ?? 0) + 1 }), {})); }
}

// one-off: data/town.json (game data, cells) -> data/town_spec.json (3D_engine town spec)
import fs from 'node:fs';
const D = JSON.parse(fs.readFileSync('data/town.json', 'utf8'));
const M = 2, GW = D.land.w + 2 * M, GH = D.land.h + 2 * M, U = 2.5; // engine grid: land plus a 2-cell margin for the walls
const e = (g) => g + M; // game cell -> engine cell
const occ = Array.from({ length: GH }, () => Array(GW).fill(null)); // null | 'road' | 'walk' | lot id
const inG = (x, z) => x >= 0 && z >= 0 && x < GW && z < GH;

// ---- roads: 3 cells wide, through the old street centres (game cells)
const vx = [12, 25], hz = [12, 20, 28, 37, 44];
const roads = [];
const x0 = e(5), x1 = e(D.land.w - 2), zTop = 1, zBot = GH - 2; // horizontals start east of the river, verticals run gate to south wall
vx.forEach((x, i) => roads.push({ id: `avenue_${i + 1}`, surface: 'dirt', width: 3, points: [[e(x), zTop], [e(x), zBot]] }));
hz.forEach((z, i) => roads.push({ id: `street_${i + 1}`, surface: 'dirt', width: 3, points: [[x0, e(z)], [x1, e(z)]] }));
const rasterRoad = (r) => { const cells = []; const [a, b] = r.points; for (let x = Math.min(a[0], b[0]); x <= Math.max(a[0], b[0]); x++) for (let z = Math.min(a[1], b[1]); z <= Math.max(a[1], b[1]); z++) for (let k = -1; k <= 1; k++) cells.push(a[0] === b[0] ? [x + k, z] : [x, z + k]); return cells; };
for (const r of roads) for (const [x, z] of rasterRoad(r)) if (inG(x, z)) occ[z][x] = 'road';

// ---- the river: game cells x < riverCols, as a water lot (not walkable)
const water = { id: 'river', x: e(0), z: e(0), w: D.land.riverCols, d: D.land.h, use: 'water' };
for (let z = water.z; z < water.z + water.d; z++) for (let x = water.x; x < water.x + water.w; x++) occ[z][x] = 'river';

// ---- sidewalks: one cell either side of every road, except over the river and outside the wall
const walkCells = [];
for (let z = 1; z < GH - 1; z++) for (let x = 1; x < GW - 1; x++) {
  if (occ[z][x]) continue;
  if ([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => occ[z + b][x + a] === 'road')) { occ[z][x] = 'walk'; walkCells.push([x, z]); }
}

// ---- lots from the places
const LOOK = {
  cityhall: { floors: 3, wall: 'stone', trim: 'cream', sign: ['cream', 'brown'], ground: 5 },
  bank: { floors: 2, wall: 'stone', trim: 'cream', sign: ['gold', 'navy'] }, clarion: { floors: 2, wall: 'brick', trim: 'cream', sign: ['cream', 'forest'] },
  precinct: { floors: 2, wall: 'brick', trim: 'cream', sign: ['gold', 'navy'] }, diner: { floors: 1, wall: 'stucco', trim: 'cream', sign: ['cream', 'oxblood'], awning: ['oxblood', 'cream'] },
  jazz: { floors: 2, wall: 'brick', trim: 'cream', sign: ['gold', 'navy'], awning: ['navy', 'cream'] }, backroom: { floors: 1, wall: 'clapboard', trim: 'brown', sign: ['cream', 'forest'], awning: ['forest', 'cream'] },
  warehouse: { floors: 2, wall: 'clapboard', trim: 'brown', sign: ['brown', 'cream'] }, board1: { floors: 2, wall: 'clapboard', trim: 'brown' }, board2: { floors: 2, wall: 'clapboard', trim: 'brown' },
  tena: { floors: 2, wall: 'brick', trim: 'cream' }, tenb: { floors: 2, wall: 'brick', trim: 'cream' }, elm1: { floors: 2, wall: 'stucco', trim: 'cream', awning: ['forest', 'cream'] },
  elm2: { floors: 2, wall: 'stucco', trim: 'cream' }, hill: { floors: 2, wall: 'stucco', trim: 'cream', ground: 5, residence: true },
  church: { floors: 1, wall: 'stucco', trim: 'cream', ground: 8 }, ironworks: { floors: 1, wall: 'brick', trim: 'brown', ground: 7 },
};
const OPEN = { docks: 'yard', railyard: 'yard', park: 'park', market: 'market' };
const roadAt = (x, z) => occ[z]?.[x] === 'road' || occ[z]?.[x] === 'walk';
const free = (x, z, id) => inG(x, z) && x > 0 && z > 0 && x < GW - 1 && z < GH - 1 && (occ[z][x] === null || occ[z][x] === id);
const places = D.places.filter((p) => !p.key.startsWith('$'));
const lots = [], specPlaces = [], buildings = {};
const FACE = { south: [0, 1], north: [0, -1], east: [1, 0], west: [-1, 0] };
for (const p of places) {
  // the place's rect (engine cells), trimmed off roads, sidewalks and lots already taken
  let r = { x: e(p.x), z: e(p.y), w: p.w, d: p.h };
  const clash = (q) => { for (let z = q.z; z < q.z + q.d; z++) for (let x = q.x; x < q.x + q.w; x++) if (!free(x, z)) return [x, z]; return null; };
  for (let guard = 0; guard < 40 && clash(r); guard++) {
    const cnt = (cells) => cells.filter(([x, z]) => !free(x, z)).length;
    const top = Array.from({ length: r.w }, (_, i) => [r.x + i, r.z]), bot = Array.from({ length: r.w }, (_, i) => [r.x + i, r.z + r.d - 1]);
    const lef = Array.from({ length: r.d }, (_, i) => [r.x, r.z + i]), rig = Array.from({ length: r.d }, (_, i) => [r.x + r.w - 1, r.z + i]);
    const sc = [['t', cnt(top) / r.w], ['b', cnt(bot) / r.w], ['l', cnt(lef) / r.d], ['r', cnt(rig) / r.d]].sort((a, b) => b[1] - a[1])[0];
    if (sc[0] === 't') { r.z++; r.d--; } else if (sc[0] === 'b') r.d--; else if (sc[0] === 'l') { r.x++; r.w--; } else r.w--;
    if (r.w < 1 || r.d < 1) break;
  }
  if (r.w < 1 || r.d < 1) { for (let z=e(p.y)-1;z<e(p.y)+p.h+1;z++) console.log(z, occ[z].map(c=>c===null?".":c==="road"?"R":c==="walk"?"w":c==="river"?"~":"L").join("")); throw new Error(`place ${p.key} has no room`); }
  const open = OPEN[p.key];
  const id = `${p.key}_lot`;
  if (open) {
    lots.push({ id, x: r.x, z: r.z, w: r.w, d: r.d, use: open });
    for (let z = r.z; z < r.z + r.d; z++) for (let x = r.x; x < r.x + r.w; x++) occ[z][x] = id;
    specPlaces.push({ id: p.key, name: p.name, lot: id, tags: p.props });
    continue;
  }
  // facing: toward the nearest sidewalk/road, measured past the lot's own edge
  const dist = {};
  for (const [f, [dx, dz]] of Object.entries(FACE)) {
    let n = 0, ok = false;
    const edge = (f === 'south') ? r.z + r.d : (f === 'north') ? r.z - 1 : (f === 'east') ? r.x + r.w : r.x - 1;
    for (let k = 0; k < 6; k++) {
      let hit = false, clear = true;
      const pos = f === 'south' || f === 'north' ? Array.from({ length: r.w }, (_, i) => [r.x + i, edge + dz * k]) : Array.from({ length: r.d }, (_, i) => [edge + dx * k, r.z + i]);
      for (const [x, z] of pos) { if (occ[z]?.[x] === 'walk') hit = true; else if (!free(x, z) ) clear = false; }
      if (hit) { ok = true; break; }
      if (!clear) break;
      n++;
    }
    dist[f] = ok ? n : Infinity;
  }
  let facing = Object.keys(dist).sort((a, b) => dist[a] - dist[b] || ['south', 'east', 'west', 'north'].indexOf(a) - ['south', 'east', 'west', 'north'].indexOf(b))[0];
  if (!Number.isFinite(dist[facing])) throw new Error(`place ${p.key} cannot reach a sidewalk`);
  // grow the lot toward its facing by the gap so its front edge touches the sidewalk; the building sits flush at the front
  const g = dist[facing], lot = { ...r }, [dx, dz] = FACE[facing];
  if (facing === 'south') lot.d += g; else if (facing === 'north') { lot.z -= g; lot.d += g; } else if (facing === 'east') lot.w += g; else { lot.x -= g; lot.w += g; }
  for (let z = lot.z; z < lot.z + lot.d; z++) for (let x = lot.x; x < lot.x + lot.w; x++) occ[z][x] = id;
  const look = LOOK[p.key] ?? { floors: 2, wall: 'brick', trim: 'cream' };
  const along = (facing === 'south' || facing === 'north') ? r.w : r.d, deep = (facing === 'south' || facing === 'north') ? r.d : r.w;
  const w = Math.min(30, Math.max(4, along * U - 0.6)), d = Math.min(40, Math.max(4, deep * U - 0.6));
  const bays = Math.max(1, Math.min(6, Math.round(w / 3.2))), door_bay = Math.ceil(bays / 2);
  const sign = look.sign && !look.residence ? { text: p.name.toUpperCase().slice(0, 24), color: look.sign[0], board: look.sign[1] } : { text: '', color: 'cream', board: 'brown' };
  const shop = !!look.sign && (look.ground ?? 4) <= 4;
  const b = {
    kind: 'building', version: 1, id: `${p.key}_building`, name: p.name, seed: 1920 + places.indexOf(p),
    footprint: { w: +w.toFixed(1), d: +d.toFixed(1) }, floors: look.floors, ground_height: look.ground ?? 4, floor_height: 3.2,
    wall: look.wall, trim: look.trim, roof: { shape: 'flat', pitch: 30, ridge: 'across', parapet: 0.6, overhang: 0, color: look.residence ? 'terracotta' : 'slate' },
    facade: { bays, side_bays: 0, back_windows: false, window_style: 'sash', storefront: shop, cornice: look.residence || p.key === 'cityhall' ? 'bracketed' : 'simple', door_side: 'front', door_bay, door_width: look.residence || p.key === 'cityhall' ? 1.8 : 1.4,
      awning: look.awning ? { on: true, color: look.awning[0], stripe: look.awning[1], depth: 1.4 } : { on: false, color: 'navy', stripe: 'navy', depth: 1.2 }, sign },
    interior: { kind: 'none', variant: 'none' },
  };
  buildings[b.id] = b;
  lots.push({ id, x: lot.x, z: lot.z, w: lot.w, d: lot.d, use: 'building', building: b.id, facing });
  specPlaces.push({ id: p.key, name: p.name, lot: id, tags: p.props });
}
lots.unshift(water);
// ---- a green belt just inside the perimeter wall (one cell wide, grass, no trees: too narrow), so people can walk the wall
const ring = [];
const runs = (cells, name) => { let cur = []; const flush = () => { if (cur.length) { const xs = cur.map((c) => c[0]), zs = cur.map((c) => c[1]); ring.push({ id: `${name}_${ring.length + 1}`, x: Math.min(...xs), z: Math.min(...zs), w: Math.max(...xs) - Math.min(...xs) + 1, d: Math.max(...zs) - Math.min(...zs) + 1, use: 'park' }); cur = []; } }; for (const c of cells) { if (occ[c[1]][c[0]] === null) cur.push(c); else flush(); } flush(); };
runs(Array.from({ length: GW - 2 }, (_, i) => [i + 1, 1]), 'belt_north'); runs(Array.from({ length: GW - 2 }, (_, i) => [i + 1, GH - 2]), 'belt_south');
runs(Array.from({ length: GH - 4 }, (_, i) => [1, i + 2]), 'belt_west'); runs(Array.from({ length: GH - 4 }, (_, i) => [GW - 2, i + 2]), 'belt_east');
for (const l of ring) { for (let z = l.z; z < l.z + l.d; z++) for (let x = l.x; x < l.x + l.w; x++) occ[z][x] = l.id; lots.push(l); }

// ---- sidewalks as one painted list per direction is overkill: one list
const sidewalks = [{ id: 'sidewalks', surface: 'plank', cells: walkCells.filter(([x, z]) => occ[z][x] === 'walk') }];

// ---- walls: the perimeter on the margin ring (cell centres), a gate at the old gate; the retaining wall along the plaza's north edge
const R = D.retainingWall;
const walls = [
  { id: 'town_wall', kind: 'perimeter', points: [[0, 0], [0, GH - 1], [GW - 1, GH - 1], [GW - 1, 0], [0, 0]], height: 4.2, gates: [{ at: [e(Math.floor(D.wall.gate.x)), 0], width: D.wall.gate.width * U }] },
  { id: 'terrace_wall', kind: 'retaining', points: [[e(Math.floor(R.from[0])), e(Math.floor(R.from[1]))], [e(Math.floor(R.to[0])), e(Math.floor(R.to[1]))]], height: 1.5 },
];

const spec = { $comment: 'Undercover\'s town as a 3D_engine town spec (kind town). Made from the old map (data/town.json cells) on a grid with a 2-cell margin round the land so the perimeter wall fits: engine cell = game cell + 2 (see src/town/world.js TOWN_FRAME). Edit this file; the game data (spots, rooms, stashes, roles) stays in town.json.',
  kind: 'town', version: 2, id: 'undercover', name: 'Undercover', seed: 1920, grid: { cell: U, w: GW, h: GH }, street: { surface: 'dirt', walk_surface: 'plank', curb: 0.15, ground: 'dirt' },
  roads: roads.map(({ id, surface, width, points }) => ({ id, surface, width, points })), sidewalks, lots, places: specPlaces, walls, buildings };
fs.writeFileSync('data/town_spec.json', JSON.stringify(spec, null, 1) + '\n');
console.log(lots.length, 'lots', specPlaces.length, 'places', 'size KB', (JSON.stringify(spec).length / 1024).toFixed(1));

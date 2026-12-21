// The whole walled town in 3D, drawn from the pure ground plan (src/town/world.js -> town_plan.js). Static scenery is
// merged into one vertex-coloured mesh; signs are small canvas textures drawn with system fonts (self-hosted by
// construction). Most buildings are empty shells; the tribunal, jail and the general's residence get their dress.
import * as THREE from 'three';
import { floorsHeight } from '../town/town_plan.js';
import { createBuilder, rng } from './geo.js';
import { mergedProps } from './props.js';
import { townObjects, wireRuns } from '../town/objects.js';

export const TOWN3D = {
  seed: 1920,
  ground: '#c8a571', grass: '#7f9a4a', path: '#d8c08e', water: '#4f7f8c',
  road: '#8b7a66', curb: '#b9ab92', sidewalk: '#d9cbb0', zebra: '#efe6d2', curbH: 0.15,
  pastels: ['#e8b4a0', '#f0d28c', '#9fd0c4', '#e9c9a7', '#c9b8e0', '#f2c3c9', '#b9d89a', '#f3e0b5'],
  wallTone: { stone: '#d8c9a8', brick: '#b46a50', brick2: '#a8684e', wood: '#a4815c', wood2: '#8d6c4c', plaster: null },
  trim: '#f4ead8', roof: '#b4553a', parapet: '#e9dcc4', window: '#34404a', shutter: '#3f6e5a', door: '#4a2e1e',
  windowEvery: 3.2, windowW: 1.1, windowH: 1.5,
  perimeter: { color: '#d6b27a', cap: '#b99158', height: 4.2, thick: 0.9, merlonEvery: 2.4, towerColor: '#c9a56d',
    // the climb spot at the entry: a low stretch of wall (3D_engine's wall climbs are baked for 1.4 to 2.6 m; the wall is 4.2 m)
    breach: { width: 3, height: 2.2, color: '#b8996a', wireClear: 1 } }, // m, m, colour, extra m of wire cleared each side
  retaining: { color: '#a89a82', cap: '#c9bca3', height: 1.9, thick: 0.7, capHeight: 0.18 },
  regime: { flag: '#2f6b3a', flag2: '#f2d04a', flag3: '#b3302c' },
  tree: { trunk: '#6b4a2e', crown: '#5f8a3e' },
};

/** Wall tone for a place: named material, else a seeded pastel (Latin plaster). */
function toneOf(look, r, C) { return C.wallTone[look.wall] ?? C.pastels[Math.floor(r() * C.pastels.length)]; }

/** A sign: system-font text on a canvas texture, as a thin plane. */
export function makeSign(text, w, h, bg = '#2f6b3a', fg = '#f4e7c2') {
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = Math.round(512 * h / w);
  const g = cv.getContext('2d');
  g.fillStyle = bg; g.fillRect(0, 0, cv.width, cv.height);
  g.strokeStyle = fg; g.lineWidth = 6; g.strokeRect(8, 8, cv.width - 16, cv.height - 16);
  g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
  let size = cv.height * 0.55; g.font = `bold ${size}px Georgia, "Times New Roman", serif`;
  while (g.measureText(text).width > cv.width * 0.88 && size > 8) { size -= 2; g.font = `bold ${size}px Georgia, "Times New Roman", serif`; }
  g.fillText(text, cv.width / 2, cv.height / 2 + 2);
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex }));
}

/** Put an object at a facade-local spot (lx along, lz out, y up), facing out of the facade. */
function onFacade(obj, pl, lx, y, lz) { const p = pl.facade.toWorld(lx, lz); obj.position.set(p.x, y, p.z); obj.rotation.y = pl.rot; return obj; }

/** Windows (and shutters) in rows on the front and back of a building. */
function windows(B, pl, h, floors, C, bars = false) {
  const f = pl.facade, n = Math.max(1, Math.floor((f.w - 1) / C.windowEvery));
  for (const side of [1, -1]) for (let fl = 0; fl < floors; fl++) for (let i = 0; i < n; i++) {
    const lx = (i - (n - 1) / 2) * C.windowEvery;
    if (side === 1 && fl === 0 && Math.abs(lx - pl.door.along) < 1.6) continue;
    const y = 1.4 + fl * 3.4 + (fl === 0 ? 0.2 : 0), lz = side === 1 ? 0.06 : -f.d - 0.06;
    const p = f.toWorld(lx, lz);
    B.block(p.x, y, p.z, C.windowW, C.windowH, 0.1, C.window, pl.rot);
    for (const s of [-1, 1]) { const q = f.toWorld(lx + s * (C.windowW / 2 + 0.25), lz); B.block(q.x, y, q.z, 0.45, C.windowH, 0.08, C.shutter, pl.rot); }
    if (bars) for (let b = -2; b <= 2; b++) { const q = f.toWorld(lx + b * 0.22, lz + side * 0.05); B.block(q.x, y, q.z, 0.05, C.windowH, 0.05, '#2b2b2b', pl.rot); }
  }
}

function door(B, pl, C, w = 1.4, h = 2.5) { const p = pl.facade.toWorld(pl.door.along, 0.07); B.block(p.x, 0, p.z, w, h, 0.12, C.door, pl.rot); }

function box(B, rect, y0, h, color, pad = 0) {
  B.block((rect[0] + rect[2]) / 2, y0, (rect[1] + rect[3]) / 2, rect[2] - rect[0] - 2 * pad, h, rect[3] - rect[1] - 2 * pad, color);
}

function tree(B, x, z, s, C) { B.cyl(x, 0, z, 0.22 * s, 0.16 * s, 2.2 * s, C.tree.trunk, 6); B.sphere(x, 2.6 * s, z, 1.5 * s, C.tree.crown, 7); }

/** Flag on a pole: three stripes, the regime's colours. */
function flag(B, x, y0, z, C, pole = 6) {
  B.cyl(x, y0, z, 0.08, 0.06, pole, '#d9d2c0', 6);
  [C.regime.flag, C.regime.flag2, C.regime.flag3].forEach((c, i) => B.block(x + 1.1, y0 + pole - 0.5 - i * 0.45, z, 2.0, 0.45, 0.05, c));
}

function shopBuilding(B, pl, r, C, o = {}) {
  const floors = pl.look.floors ?? 2, h = floorsHeight(floors), fr = pl.footprint.rect, tone = o.tone ?? toneOf(pl.look, r, C);
  box(B, fr, 0, h, tone);
  box(B, fr, h, 0.6, C.parapet, -0.15);
  box(B, fr, h - 0.05, 0.1, '#7a6a58', 0.3);
  box(B, fr, 0, 0.5, C.trim, -0.05);
  windows(B, pl, h, floors, C, o.bars);
  door(B, pl, C);
  return h;
}

function houses(B, pl, r, C) {
  const f = pl.facade, n = 3, w = f.w / n - 0.8;
  for (let i = 0; i < n; i++) {
    const lx = (i - (n - 1) / 2) * (f.w / n), c = f.toWorld(lx, -f.d / 2), tone = C.pastels[Math.floor(r() * C.pastels.length)];
    B.block(c.x, 0, c.z, w, 5.2, f.d - 1, tone, pl.rot);
    B.cone(c.x, 5.2, c.z, Math.min(w, f.d - 1) * 0.72, 2.0, C.roof, 4);
    const d = f.toWorld(lx, 0.06); B.block(d.x, 0, d.z, 1.1, 2.3, 0.1, C.door, pl.rot);
    for (const s of [-1, 1]) { const q = f.toWorld(lx + s * w * 0.28, 0.06); B.block(q.x, 1.4, q.z, 0.9, 1.3, 0.1, C.window, pl.rot); B.block(q.x, 3.6, q.z, 0.9, 1.2, 0.1, C.window, pl.rot); }
  }
}

/** The general's residence (Hilltop): a grand villa with a first-floor balcony over the street door. */
function residence(B, pl, C, extras) {
  const f = pl.facade, fr = pl.footprint.rect, h = floorsHeight(2);
  box(B, fr, 0, h, '#f2c3c9');
  box(B, fr, h, 0.7, '#f7e6d4', -0.2);
  box(B, fr, 0, 0.6, C.trim, -0.05);
  windows(B, pl, h, 2, C);
  door(B, pl, C, 1.8, 2.8);
  // portico columns either side of the door
  for (const s of [-1, 1]) { const p = f.toWorld(pl.door.along + s * 2.0, 1.6); B.cyl(p.x, 0, p.z, 0.28, 0.24, 4.4, '#f4ead8', 10); }
  // the balcony: a slab on the columns, a balustrade, French doors behind
  const BAL = extras.balcony, bc = f.toWorld(pl.door.along, BAL.depth / 2);
  B.block(bc.x, BAL.floorY - 0.25, bc.z, BAL.width, 0.25, BAL.depth, '#efe0c8', pl.rot);
  for (let i = 0; i <= 12; i++) { const p = f.toWorld(pl.door.along - BAL.width / 2 + (i * BAL.width) / 12, BAL.depth - 0.1); B.cyl(p.x, BAL.floorY, p.z, 0.07, 0.07, 1.0, '#f4ead8', 6); }
  const rail = f.toWorld(pl.door.along, BAL.depth - 0.1); B.block(rail.x, BAL.floorY + 1.0, rail.z, BAL.width + 0.2, 0.14, 0.24, '#f4ead8', pl.rot);
  for (const s of [-1, 1]) { const p = f.toWorld(pl.door.along + s * (BAL.width / 2), BAL.depth / 2); B.block(p.x, BAL.floorY + 1.0, p.z, 0.2, 0.14, BAL.depth, '#f4ead8', pl.rot); }
  const fd = f.toWorld(pl.door.along, 0.08); B.block(fd.x, BAL.floorY, fd.z, 1.8, 2.6, 0.1, '#5a3a24', pl.rot);
  flag(B, fr[0] + 1, h + 0.7, (fr[1] + fr[3]) / 2, C, 5);
  // garden hedges along the street side
  for (const s of [-1, 1]) { const p = f.toWorld(s * (f.w / 2 - 2.5), 1.3); B.block(p.x, 0, p.z, 4, 1.1, 0.9, '#4f7a36', pl.rot); }
  extras.balconySpot = { ...f.toWorld(pl.door.along, BAL.depth / 2), y: BAL.floorY, heading: pl.rot };
}

/** The tribunal (City Hall): stone, columned portico, steps, a dome and the flag. */
function tribunal(B, pl, C) {
  const f = pl.facade, fr = pl.footprint.rect, h = shopBuilding(B, pl, () => 0, C, { tone: '#e3d6b8' });
  for (let i = 0; i < 6; i++) { const p = f.toWorld(-5 + i * 2, 1.2); B.cyl(p.x, 0.5, p.z, 0.35, 0.3, h - 1.6, '#f1e8d4', 10); }
  const pc = f.toWorld(0, 1.2); B.block(pc.x, h - 1.1, pc.z, 12.4, 0.9, 2.2, '#efe5cf', pl.rot);
  for (let s = 0; s < 3; s++) { const p = f.toWorld(0, 2.6 - s * 0.45); B.block(p.x, 0, p.z, 13 - s * 0.4, 0.18 * (s + 1), 0.6, '#d9cdb2', pl.rot); }
  const cx = (fr[0] + fr[2]) / 2, cz = (fr[1] + fr[3]) / 2;
  B.cyl(cx, h, cz, 3.2, 3.2, 1.6, '#e3d6b8', 16); B.sphere(cx, h + 1.6, cz, 3.0, '#5f8d86', 16);
  flag(B, cx, h + 4.4, cz, C, 4);
  return h;
}

function church(B, pl, C) {
  const f = pl.facade, fr = pl.footprint.rect;
  box(B, fr, 0, 8, '#efe3cf'); box(B, fr, 8, 0.5, C.parapet, -0.15);
  door(B, pl, C, 2.2, 3.6);
  const t = f.toWorld(-f.w / 2 + 2.2, -2.2); B.block(t.x, 0, t.z, 3.6, 14, 3.6, '#efe3cf'); B.cone(t.x, 14, t.z, 2.6, 4, C.roof, 4);
  B.block(t.x, 18, t.z, 0.15, 1.6, 0.15, '#c9a74a'); B.block(t.x, 18.9, t.z, 0.9, 0.15, 0.15, '#c9a74a', pl.rot);
  const o = f.toWorld(1.5, 0.07); B.cyl(o.x, 5.6, o.z, 1.0, 1.0, 0.1, '#6aa0b5', 12);
}

function works(B, pl, C) {
  const fr = pl.footprint.rect; box(B, fr, 0, 9, '#9b6a52'); box(B, fr, 9, 0.4, '#6d5444', -0.1); door(B, pl, C, 4, 4);
  for (const k of [0.25, 0.75]) B.cyl(fr[0] + (fr[2] - fr[0]) * k, 9, fr[1] + 3, 0.9, 0.7, 12, '#7d4a38', 10);
}

function park(B, pl, C, r, town) {
  const [x0, z0, x1, z1] = pl.rect;
  B.flat(x0, z0, x1, z1, 0.02, C.grass);
  B.flat((x0 + x1) / 2 - 1.2, z0, (x0 + x1) / 2 + 1.2, z1, 0.03, C.path);
  B.flat(x0, (z0 + z1) / 2 - 1.2, x1, (z0 + z1) / 2 + 1.2, 0.035, C.path);
  for (const [x, z] of [[x0 + 1.8, z0 + 1.8], [x1 - 1.8, z0 + 1.8], [x0 + 1.8, z1 - 1.8], [x1 - 1.8, z1 - 1.8]]) tree(B, x, z, 1, C);
  // the execution yard: a post (the sandbag wall behind it is the engine's sandbag_wall, in data/town.json objects), chalk marks on the firing line
  const post = town.where('execution_post'), line = town.where('execution_firing_line');
  B.cyl(post.x, 0, post.z, 0.16, 0.14, 2.3, '#6b4a2e', 6);
  B.flat(line.x - 3, line.z - 0.08, line.x + 3, line.z + 0.08, 0.05, '#f4f0e6');
}

function market(B, pl, C, r) {
  const [x0, z0, x1, z1] = pl.rect; B.flat(x0, z0, x1, z1, 0.02, '#cdb38a');
  for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) {
    const x = x0 + 2 + i * 3.2, z = z0 + 2.5 + j * 4.5, c = C.pastels[Math.floor(r() * C.pastels.length)];
    B.block(x, 0, z, 2.4, 0.9, 1.2, '#8d6c4c'); for (const s of [-1, 1]) B.cyl(x + s * 1.1, 0, z - 0.5, 0.05, 0.05, 2.3, '#6b4a2e', 4);
    B.box(x, 2.35, z, 2.8, 0.1, 1.8, c); B.box(x, 1.1, z, 1.8, 0.3, 0.8, '#d9873a');
  }
}

function docks(B, pl, C) {
  const [x0, z0, x1, z1] = pl.rect; B.flat(x0, z0, x1, z1, 0.03, '#9c7b55');
  for (let k = 0; k < 3; k++) B.block(2, -0.2, z0 + 3 + k * 6, 16, 0.3, 2.4, '#8a6a46');
  for (let k = 0; k < 5; k++) B.block(x0 + 2 + k * 2, 0, z1 - 2, 1.2, 1.2, 1.2, '#a88454');
}

function railyard(B, pl, C) {
  const [x0, z0, x1, z1] = pl.rect; B.flat(x0, z0, x1, z1, 0.02, '#8f8170');
  for (const x of [x0 + 4, x0 + 9]) { for (const s of [-0.72, 0.72]) B.block(x + s, 0, (z0 + z1) / 2, 0.1, 0.15, z1 - z0, '#5a5a5a'); for (let z = z0; z < z1; z += 1.2) B.block(x, 0, z, 2.2, 0.08, 0.3, '#5d4630'); }
  B.block(x0 + 4, 0.6, z0 + 8, 2.8, 3, 9, '#7d3a2c');
}

/** The perimeter wall with merlons, corner towers and one gate with towers and a lintel. */
function perimeter(B, town, C, signs, entry) {
  const U = town.U, W = town.data.wall, P = C.perimeter;
  const L = W.inset * U, x0 = L, z0 = L, x1 = town.world.land.w * U - L, z1 = town.world.land.h * U - L;
  const gx = W.gate.x * U, gw = W.gate.width * U;
  const seg = (ax, az, bx, bz) => {
    const len = Math.hypot(bx - ax, bz - az); if (len < 0.1) return;
    const ry = Math.atan2(bx - ax, bz - az) + Math.PI / 2, cx = (ax + bx) / 2, cz = (az + bz) / 2;
    B.block(cx, 0, cz, len, P.height, P.thick, P.color, ry);
    const n = Math.floor(len / P.merlonEvery);
    for (let i = 0; i < n; i++) { const t = (i + 0.5) / n; B.block(ax + (bx - ax) * t, P.height, az + (bz - az) * t, P.merlonEvery * 0.5, 0.7, P.thick + 0.1, P.cap, ry); }
  };
  // the entry's wall: the nearest of the four; the climb spot is a low stretch of it, centred on the entry
  const Q = P.breach, sides = entry ? [['north', Math.abs(entry.z - z0)], ['east', Math.abs(entry.x - x1)], ['south', Math.abs(entry.z - z1)], ['west', Math.abs(entry.x - x0)]].sort((p, q) => p[1] - q[1]) : null;
  const bside = sides?.[0][0];
  const low = (ax, az, bx, bz) => { const len = Math.hypot(bx - ax, bz - az), ry = Math.atan2(bx - ax, bz - az) + Math.PI / 2; B.block((ax + bx) / 2, 0, (az + bz) / 2, len, Q.height, P.thick, Q.color, ry); };
  let breach = null;
  const side = (name, ax, az, bx, bz) => {
    if (name !== bside) return seg(ax, az, bx, bz);
    const len = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / len, uz = (bz - az) / len, t = Math.min(len - Q.width / 2, Math.max(Q.width / 2, (entry.x - ax) * ux + (entry.z - az) * uz));
    const p1 = { x: ax + ux * (t - Q.width / 2), z: az + uz * (t - Q.width / 2) }, p2 = { x: ax + ux * (t + Q.width / 2), z: az + uz * (t + Q.width / 2) };
    seg(ax, az, p1.x, p1.z); low(p1.x, p1.z, p2.x, p2.z); seg(p2.x, p2.z, bx, bz);
    breach = { a: p1, b: p2, height: Q.height, top: Q.height, thick: P.thick, side: name };
  };
  seg(x0, z0, gx - gw / 2, z0); seg(gx + gw / 2, z0, x1, z0);
  side('east', x1, z0, x1, z1); side('south', x1, z1, x0, z1); side('west', x0, z1, x0, z0);
  // (an entry on the gate wall gets no climb spot: info.breach is null and the opening falls back to the retaining wall)
  for (const [x, z] of [[x0, z0], [x1, z0], [x1, z1], [x0, z1]]) { B.block(x, 0, z, 3, P.height + 2, 3, P.towerColor); B.block(x, P.height + 2, z, 3.6, 0.6, 3.6, P.cap); }
  for (const s of [-1, 1]) { const x = gx + s * (gw / 2 + 1.4); B.block(x, 0, z0, 2.8, P.height + 3, 2.8, P.towerColor); B.block(x, P.height + 3, z0, 3.3, 0.6, 3.3, P.cap); flag(B, x, P.height + 3.6, z0, C, 3); }
  B.block(gx, P.height + 1.2, z0, gw + 0.4, 1.4, 1.6, P.cap);
  const sign = makeSign('¡VIVA EL GENERAL!', gw - 0.4, 1.0); sign.position.set(gx, P.height + 1.9, z0 + 0.82); signs.push(sign);
  const sb = sign.clone(); sb.position.z = z0 - 0.82; sb.rotation.y = Math.PI; signs.push(sb);
  return { x0, z0, x1, z1, gate: { x: gx, z: z0, width: gw }, breach };
}

/** Is this wire piece over the climb spot (so the wire is left off it)? Pure. */
export function inBreach(br, w, C = TOWN3D) {
  if (!br) return false;
  const ex = C.perimeter.breach.wireClear + C.perimeter.thick, vertical = Math.abs(br.a.x - br.b.x) < Math.abs(br.a.z - br.b.z);
  const lo = vertical ? Math.min(br.a.z, br.b.z) : Math.min(br.a.x, br.b.x), hi = vertical ? Math.max(br.a.z, br.b.z) : Math.max(br.a.x, br.b.x);
  const along = vertical ? w.z : w.x, across = vertical ? Math.abs(w.x - br.a.x) : Math.abs(w.z - br.a.z);
  return across <= ex + 2 && along >= lo - C.perimeter.breach.wireClear && along <= hi + C.perimeter.breach.wireClear;
}

function retaining(B, town, C) {
  const R = town.data.retainingWall, U = town.U, Q = C.retaining;
  const a = { x: R.from[0] * U, z: R.from[1] * U }, b = { x: R.to[0] * U, z: R.to[1] * U };
  const len = Math.hypot(b.x - a.x, b.z - a.z), ry = Math.atan2(b.x - a.x, b.z - a.z) + Math.PI / 2;
  B.block((a.x + b.x) / 2, 0, (a.z + b.z) / 2, len, Q.height, Q.thick, Q.color, ry);
  B.block((a.x + b.x) / 2, Q.height, (a.z + b.z) / 2, len + 0.2, Q.capHeight, Q.thick + 0.2, Q.cap, ry);
  // the upper terrace behind it: a raised lawn strip the wall holds back
  B.flat(Math.min(a.x, b.x), a.z - 3, Math.max(a.x, b.x), a.z - Q.thick / 2, 0.04, '#88a253');
  return { a, b, height: Q.height, top: Q.height + Q.capHeight, thick: Q.thick };
}

/** A jeep and an armoured truck, low-poly, facing +z (into town) by default. */
export function vehicle(B, kind, x, z, ry) {
  const put = (lx, y, lz, w, h, d, c) => { const c0 = Math.cos(ry), s0 = Math.sin(ry); B.block(x + lx * c0 + lz * s0, y, z - lx * s0 + lz * c0, w, h, d, c, ry); };
  const wheel = (lx, lz, r) => { const c0 = Math.cos(ry), s0 = Math.sin(ry); const g = new THREE.CylinderGeometry(r, r, 0.3, 10); g.rotateZ(Math.PI / 2); g.rotateY(ry); g.translate(x + lx * c0 + lz * s0, r, z - lx * s0 + lz * c0); B.raw(g, '#1f1f1f'); };
  if (kind === 'jeep') {
    put(0, 0.45, 0, 1.7, 0.7, 3.4, '#5b6b3a'); put(0, 1.15, 0.7, 1.6, 0.06, 0.06, '#3a3a3a'); put(0, 1.15, 0.7, 1.5, 0.5, 0.05, '#9fb2b8');
    put(0, 0.95, -0.7, 1.5, 0.35, 1.2, '#4a5730');
    for (const [lx, lz] of [[-0.85, 1.1], [0.85, 1.1], [-0.85, -1.1], [0.85, -1.1]]) wheel(lx, lz, 0.38);
  } else {
    put(0, 0.6, 0, 2.4, 1.0, 6.2, '#4e5a36'); put(0, 1.6, -0.9, 2.3, 1.7, 4.2, '#56623c'); put(0, 1.6, 2.0, 2.1, 1.2, 1.6, '#4e5a36');
    put(0, 2.25, 2.82, 1.6, 0.4, 0.05, '#2a2a2a'); put(0, 3.35, -0.4, 0.8, 0.4, 0.8, '#3f4a2c'); put(0, 3.55, 0.3, 0.12, 0.12, 1.4, '#2a2a2a');
    for (const lz of [-2.2, -0.9, 2.0]) for (const lx of [-1.2, 1.2]) wheel(lx, lz, 0.55);
  }
}

/**
 * Build the town into a THREE.Group. Returns { group, colliders, info }: info has the wall, gate, retaining wall,
 * balcony spot and the places by role, for the camera and later steps. Nothing here decides game rules.
 */
export function buildTown3D(town, C = TOWN3D, opts = {}) {
  const r = rng(C.seed), plan = town.plan, B = createBuilder(), signs = [];
  B.raw = (g, color) => B.addGeo(g, color);
  const b = plan.bounds, rw = town.world.land.w * town.U;
  // land and river
  B.flat(b.minX - 40, b.minZ - 40, b.maxX + 40, b.maxZ + 40, -0.01, C.ground);
  B.flat(b.minX - 40, b.minZ - 40, town.data.land.riverCols * town.U, b.maxZ + 40, 0.0, C.water);
  for (const rd of plan.roads) B.flat(rd[0], rd[1], rd[2], rd[3], 0.01, C.road);
  for (const s of plan.sidewalks) B.block((s[0] + s[2]) / 2, 0, (s[1] + s[3]) / 2, s[2] - s[0], C.curbH, s[3] - s[1], C.sidewalk);
  for (const cw of plan.crosswalks) {
    const along = cw[2] - cw[0] > cw[3] - cw[1];
    const n = Math.floor((along ? cw[2] - cw[0] : cw[3] - cw[1]) / 0.9);
    for (let i = 0; i < n; i++) along
      ? B.flat(cw[0] + i * 0.9 + 0.1, cw[1] + 0.3, cw[0] + i * 0.9 + 0.55, cw[3] - 0.3, 0.02, C.zebra)
      : B.flat(cw[0] + 0.3, cw[1] + i * 0.9 + 0.1, cw[2] - 0.3, cw[1] + i * 0.9 + 0.55, 0.02, C.zebra);
  }
  const info = { roles: {}, balcony: { width: 5, depth: 1.8, floorY: 4.4 } };
  const own = []; // buildings with a footprint: each its own mesh, so the camera can see through one (see_through.js)
  const town0 = B;
  for (const pl of plan.places) {
    const role = town.data.places.find((p) => p.key === pl.key)?.role ?? 'shell';
    (info.roles[role] ??= []).push(pl.key);
    if (pl.apron) town0.flat(pl.apron[0], pl.apron[1], pl.apron[2], pl.apron[3], 0.012, C.sidewalk);
    const signs0 = signs.length, PB = pl.footprint ? createBuilder() : town0;
    { const B = PB; // this place's builder
    if (role === 'residence') residence(B, pl, C, info);
    else if (role === 'tribunal') { tribunal(B, pl, C); const s = makeSign('PALACIO DE JUSTICIA', 9, 1.0); onFacade(s, pl, 0, 8.6, 0.12); signs.push(s); }
    else if (role === 'jail') { shopBuilding(B, pl, r, C, { tone: '#c7b08a', bars: true }); const s = makeSign('CÁRCEL MUNICIPAL', 7, 0.9, '#3b2f28'); onFacade(s, pl, 0, 3.4, 0.12); signs.push(s); }
    else if (pl.kind === 'park') park(B, pl, C, r, town);
    else if (pl.kind === 'market') market(B, pl, C, r);
    else if (pl.kind === 'docks') docks(B, pl, C);
    else if (pl.kind === 'rail') railyard(B, pl, C);
    else if (pl.kind === 'church') church(B, pl, C);
    else if (pl.kind === 'works') works(B, pl, C);
    else if (pl.kind === 'houses') houses(B, pl, r, C);
    else shopBuilding(B, pl, r, C);
    if (pl.look.sign && role === 'shell' && pl.facade) { const s = makeSign(pl.name.toUpperCase(), Math.min(8, pl.facade.w - 2), 0.8, pl.look.sign[0], pl.look.sign[1]); onFacade(s, pl, 0, 3.2, 0.12); signs.push(s); }
    }
    if (PB !== town0 && PB.count) own.push({ key: pl.key, rect: pl.footprint.rect, builder: PB, signs: signs.splice(signs0) });
  }
  // street trees on the sidewalks, every so often, away from crossings
  for (const s of plan.sidewalks) {
    const long = Math.max(s[2] - s[0], s[3] - s[1]); if (long < 14) continue;
    const alongX = s[2] - s[0] > s[3] - s[1];
    for (let t = 6; t < long - 6; t += 14) if (r() < 0.6) tree(B, alongX ? s[0] + t : (s[0] + s[2]) / 2, alongX ? (s[1] + s[3]) / 2 : s[1] + t, 0.8, C);
  }
  info.wall = perimeter(B, town, C, signs, opts.entry);
  info.breach = info.wall.breach;
  info.retaining = retaining(B, town, C);
  // body stashes in the open town: crates, bushes, closets (drawn as engine props with the occupied-town pieces below)
  info.stashes = [];
  for (const [id, st] of Object.entries(town.data.stashes ?? {})) {
    if (!st.at || id.startsWith('$')) continue; // room stashes (pantry, closets) are drawn by their room
    info.stashes.push({ id, kind: st.kind, x: st.at[0] * town.U, z: st.at[1] * town.U });
  }
  const truck = town.where('truck'), stop = town.where('convoy_stop');
  vehicle(B, 'truck', truck.x + 3.2, truck.z + 2, 0);
  vehicle(B, 'jeep', stop.x - 3.4, stop.z + 1.5, 0.15);
  info.vehicles = [{ kind: 'truck', x: truck.x + 3.2, z: truck.z + 2 }, { kind: 'jeep', x: stop.x - 3.4, z: stop.z + 1.5 }];
  const group = new THREE.Group();
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true });
  group.add(B.mesh(mat));
  // 3D_engine's occupied-town props (checkpoint, sentry boxes, sandbags, flagpole), the stashes, and wire on the wall top
  group.add(mergedProps([...townObjects(town.data, town.U), ...wireRuns(town.data).filter((w) => !inBreach(info.breach, w, C)).map((w) => ({ kind: 'barbed_wire', ...w }))]));
  for (const s of signs) group.add(s);
  // each building: its own mesh and material (faded on its own), its signs with it; h: its top, for the camera's test
  info.buildings = own.map((b) => {
    const g = new THREE.Group(), mesh = b.builder.mesh(mat.clone()); g.add(mesh, ...b.signs); group.add(g);
    mesh.geometry.computeBoundingBox();
    return { key: b.key, rect: b.rect, h: mesh.geometry.boundingBox.max.y, group: g };
  });
  group.userData.info = info;
  return { group, info, parts: B.count };
}

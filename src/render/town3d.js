// The walled town in 3D, from 3D_engine's town builder: the engine draws the ground, roads, sidewalks, park, market,
// river and the perimeter and terrace walls (buildTown), and each building (buildBuilding), which is built on its own
// materials so the camera can fade one building at a time (see_through.js). What is Undercover's alone is drawn here:
// the gate (towers, flags, the regime's sign), the general's balcony, the execution post, the truck and tourer (the engine's street-kit vehicles), and the
// door signs. The engine's town sits `town.off` metres from the game's origin (src/town/world.js), so its group is moved
// back by that. Props and wire come from props.js. Nothing here decides game rules.
import * as THREE from 'three';
import { buildTown } from '../../vendor/3d_engine/towns.js';
import { buildBuilding } from '../../vendor/3d_engine/buildings.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { createBuilder } from './geo.js';
import { boxUV } from '../../vendor/3d_engine/box_uv.js';
import { buildVehicles } from './street_kit.js';
import { shapePen } from '../../vendor/3d_engine/shape_pen.js';
import { dressFacade } from '../../vendor/3d_engine/kits/street_1924/facades.js';
import { marketStalls } from '../../vendor/3d_engine/kits/street_1924/market.js';
import { townDressing } from '../../vendor/3d_engine/town_dress.js';
import { mergedProps } from './props.js';
import { townObjects, wireRuns } from '../town/objects.js';
import { STREETS, SURFACES, groundUvMetres } from './surfaces.js';
import { openBalconyDoor } from './balcony_door.js';

export const TOWN3D = {
  seed: 1920,
  // the engine's ground slots, in the game's warm palette (anything missing is the engine's plain colour)
  colors: { ground_dirt: '#c8a571', road_dirt: '#8b7a66', walk_plank: '#d9cbb0', curb: '#b9ab92', park: '#7f9a4a', market: '#cdb38a', plaza: '#c9bfa8', yard: '#9c7b55', lot: '#b89f78', open: '#c8a571', water: '#4f7f8c', wall_perimeter: '#d6b27a', wall_retaining: '#a89a82', lod_box: '#b4553a' },
  tower: { color: '#c9a56d', cap: '#b99158', width: 3, extra: 2 }, // corner towers and the gate's towers (m)
  retaining: { height: 1.5, capHeight: 0, thick: 0.5 }, // the terrace wall in data/town_spec.json (walls: retaining)
  // the perimeter wall is the spec's (height, thickness); the climb spot at the entry is a low block in the second gate the spec leaves there
  // (3D_engine's wall climbs are baked for 1.4 to 2.6 m, the wall is 4.2 m)
  perimeter: { height: 4.2, thick: 0.6, breach: { width: 3, height: 2.2, color: '#b8996a', wireClear: 1 } }, // m, m, colour, extra m of wire cleared each side
  gate: { towerExtra: 3, lintel: 1.4, sign: '¡VIVA EL GENERAL!' },
  regime: { flag: '#2f6b3a', flag2: '#f2d04a', flag3: '#b3302c', pole: '#d9d2c0' },
  balcony: { width: 5, depth: 1.8, floorY: 5.0, breaks: 2.6 }, // breaks: m of front railing that can give way // the general's balcony over the residence's street door
  post: { color: '#6b4a2e', height: 2.3 }, // the execution post in the plaza
  slots: ['brick', 'stone', 'clapboard', 'stucco', 'glass', 'door', 'floor_slab'], // building slots that are plain materials; roof, trim, awning and sign take the spec's colour
  roughness: 0.9,
};

/** A sign: system-font text on a canvas texture, as a thin plane. */
export function makeSign(text, w, h, bg = '#2f6b3a', fg = '#f4e7c2') {
  const cv = document.createElement('canvas'); cv.width = 1024; cv.height = Math.max(24, Math.round(1024 * h / w)); const edge = Math.max(2, cv.height * 0.055), inset = cv.height * 0.09; // the border keeps to the sign's height: on a long low board a fixed one ran through the letters
  const g = cv.getContext('2d');
  g.fillStyle = bg; g.fillRect(0, 0, cv.width, cv.height);
  g.strokeStyle = fg; g.lineWidth = edge; g.strokeRect(inset, inset, cv.width - 2 * inset, cv.height - 2 * inset);
  g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
  let size = cv.height * 0.55; g.font = `bold ${size}px Georgia, "Times New Roman", serif`;
  while (g.measureText(text).width > cv.width * 0.88 && size > 8) { size -= 2; g.font = `bold ${size}px Georgia, "Times New Roman", serif`; }
  g.fillText(text, cv.width / 2, cv.height * 0.53);
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex }));
}

const hex = (n) => `#${n.toString(16).padStart(6, '0')}`;

/** The town's own materials for the engine's ground slots. */
function groundMaterials(C, surf = null) {
  const out = {};
  for (const [slot, color] of Object.entries(C.colors)) {
    out[slot] = new THREE.MeshStandardMaterial({ color, roughness: slot === 'water' ? 0.2 : C.roughness });
    const g = SURFACES.ground[slot]; if (surf && g) surf.bind(out[slot], g.tex, { tint: g.tint, gain: g.gain, slot }); // a textured ground slot (surfaces.js)
  }
  return out;
}

/** One building's own materials (so one building can fade alone): plain slots as materials, spec-coloured slots as makers. */
export function buildingMaterials(C, surf = null, wash = null) {
  const std = (color) => new THREE.MeshStandardMaterial({ color, roughness: C.roughness });
  const colors = { brick: '#b46a50', stone: '#d8c9a8', clapboard: '#d9c9a8', stucco: '#e8c9a8', glass: '#34454f', door: '#4a2e1e', floor_slab: '#2a2622' };
  const m = {};
  for (const slot of C.slots) m[slot] = std(colors[slot]);
  m.glass.transparent = true; m.glass.opacity = 0.85;
  if (surf) for (const [slot, b] of Object.entries(SURFACES.buildings)) if (m[slot]) surf.bind(m[slot], b.tex, { tint: b.tint, gain: b.gain, slot, wash: slot === 'stucco' || slot === 'clapboard' ? wash : null });
  for (const slot of ['roof', 'trim', 'awning', 'awning_stripe']) m[slot] = (c) => { const x = std(c); if (surf && slot === 'roof' && SURFACES.buildings.roof) surf.bind(x, SURFACES.buildings.roof.tex, { tint: new THREE.Color(c).lerp(new THREE.Color('#ffffff'), SURFACES.roofLighten).getStyle(), slot: 'roof' }); return x; };
  m.sign = (c) => new THREE.MeshBasicMaterial({ color: c });
  return m;
}

const tower = (B, x, z, h, C) => { B.block(x, 0, z, C.tower.width, h + C.tower.extra, C.tower.width, C.tower.color); B.block(x, h + C.tower.extra, z, C.tower.width + 0.6, 0.6, C.tower.width + 0.6, C.tower.cap); };
const flag = (B, x, y0, z, C, pole = 6) => {
  B.cyl(x, y0, z, 0.08, 0.06, pole, C.regime.pole, 6);
  [C.regime.flag, C.regime.flag2, C.regime.flag3].forEach((c, i) => B.block(x + 1.1, y0 + pole - 0.5 - i * 0.45, z, 2.0, 0.45, 0.05, c));
};

/** The balcony over a building's door: slab and balustrade, in a group at the building's origin (its door: balcony_door.js). */
function balcony(built, C) {
  const B = createBuilder(), BAL = C.balcony, d = built.door, hd = d.heading;
  // in building space: the door's outward direction is (sin hd, cos hd); the balcony sits out from the door at its wall
  const put = (lx, y0, lz, w, h, dd, c) => B.block(d.x + Math.sin(hd) * lz + Math.cos(hd) * lx, y0, d.z + Math.cos(hd) * lz - Math.sin(hd) * lx, w, h, dd, c, hd);
  put(0, BAL.floorY - 0.25, BAL.depth / 2, BAL.width, 0.25, BAL.depth, '#efe0c8');
  // the middle of the front railing is a piece of its own, built about its foot (+z outward): the loosened rail takes it with it (falls.js)
  const K = createBuilder(), half = BAL.breaks / 2, end = BAL.width / 2 + 0.1;
  for (let i = 0; i <= 12; i++) { const x = -BAL.width / 2 + (i * BAL.width) / 12; if (Math.abs(x) <= half) K.block(x, 0, 0, 0.12, 1.0, 0.12, '#f4ead8'); else put(x, BAL.floorY, BAL.depth - 0.1, 0.12, 1.0, 0.12, '#f4ead8'); }
  K.block(0, 1.0, 0, 2 * half + 0.1, 0.14, 0.24, '#f4ead8');
  for (const s of [-1, 1]) put(s * (end + half + 0.05) / 2, BAL.floorY + 1.0, BAL.depth - 0.1, end - half - 0.05, 0.14, 0.24, '#f4ead8');
  for (const s of [-1, 1]) put(s * BAL.width / 2, BAL.floorY + 1.0, BAL.depth / 2, 0.2, 0.14, BAL.depth, '#f4ead8');
  const out = B.mesh(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }));
  const piece = new THREE.Group(); piece.name = 'balcony_break'; piece.add(K.mesh(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }))); piece.rotation.order = 'YXZ'; piece.rotation.y = hd;
  piece.position.set(d.x + Math.sin(hd) * (BAL.depth - 0.1), BAL.floorY, d.z + Math.cos(hd) * (BAL.depth - 0.1)); out.add(piece);
  out.userData.piece = piece; return out;
}

/**
 * Build the town into a THREE.Group. Returns { group, info }: info has the perimeter and terrace walls, the buildings
 * (key, footprint rect, height, group: each fades alone), the balcony spot, the places by role and the vehicles.
 */
/** Is this wire piece over the climb spot (so the wire is left off it)? Pure. */
export function inBreach(br, w, C = TOWN3D) {
  if (!br) return false;
  const ex = C.perimeter.breach.wireClear + C.perimeter.thick, vertical = Math.abs(br.a.x - br.b.x) < Math.abs(br.a.z - br.b.z);
  const lo = vertical ? Math.min(br.a.z, br.b.z) : Math.min(br.a.x, br.b.x), hi = vertical ? Math.max(br.a.z, br.b.z) : Math.max(br.a.x, br.b.x);
  const along = vertical ? w.z : w.x, across = vertical ? Math.abs(w.x - br.a.x) : Math.abs(w.z - br.a.z);
  return across <= ex + 2 && along >= lo - C.perimeter.breach.wireClear && along <= hi + C.perimeter.breach.wireClear;
}

/** The climb spot: the spec's perimeter gate nearest the entry, as a wall a-b in game metres (null when none is near). */
function breachAt(town, entry, C) {
  if (!entry) return null;
  const Q = C.perimeter.breach, U = town.U, off = town.off, P = town.perimeter;
  let best = null;
  for (const wl of town.spec.walls ?? []) if (wl.kind === 'perimeter') for (const g of wl.gates ?? []) {
    const x = (g.at[0] + 0.5) * U - off, z = (g.at[1] + 0.5) * U - off;
    const side = [['north', Math.abs(z - P.z0)], ['east', Math.abs(x - P.x1)], ['south', Math.abs(z - P.z1)], ['west', Math.abs(x - P.x0)]].sort((p, q) => p[1] - q[1])[0][0];
    if (Math.abs(x - P.gate.x) < 1 && side === 'north') continue; // the town's own gate
    const d = Math.hypot(entry.x - x, entry.z - z); if (d < 3 && (!best || d < best.d)) best = { d, x, z, side };
  }
  if (!best) return null;
  const h = Q.width / 2, vertical = best.side === 'east' || best.side === 'west', wx = best.side === 'east' ? P.x1 : best.side === 'west' ? P.x0 : best.x, wz = best.side === 'north' ? P.z0 : best.side === 'south' ? P.z1 : best.z;
  return { a: vertical ? { x: wx, z: wz - h } : { x: wx - h, z: wz }, b: vertical ? { x: wx, z: wz + h } : { x: wx + h, z: wz }, height: Q.height, top: Q.height, thick: P.thickness, side: best.side };
}

/** The market's stalls in full (the street kit's), in place of the town builder's plain boxes: same spots, same footprint, so walking and cover are unchanged. */
function dressMarket(world, plain, town, surfaces) {
  const stalls = townDressing(town.plan).flatMap((d) => d.stalls); if (!stalls.length) return; const gone = []; plain.traverse((o) => { if (o.isMesh && /^town_stall/.test(o.name)) gone.push(o); });
  const m = marketStalls(THREE, { mergeGeometries }, stalls.map((s) => ({ ...s, y: town.surfaceY(s.x - town.off, s.z - town.off) }))); surfaces.bind(m.wood, 'worn_planks', { tint: '#ffe9cf', gain: 2.6 }); for (const o of gone) o.removeFromParent(); world.add(m.group);
  m.group.getObjectByName('market_goods').castShadow = false; // apples: the awnings above them already shade the ground
}

export function buildTown3D(town, C = TOWN3D, opts = {}) {
  const off = town.off, group = new THREE.Group(), world = new THREE.Group(); world.position.set(-off, 0, -off); group.add(world);
  // the engine's ground, roads, walls, parks, market and river (buildings and objects are drawn below: each on its own; a building's plot is open ground, not a yard, which would fence it in across its own door)
  const bare = { ...town.spec, objects: undefined, lots: town.spec.lots.map((l) => (l.use === 'building' ? { ...l, use: 'open' } : l)) };
  const ground = buildTown(bare, groundMaterials(C, opts.surfaces), C.seed, { device: 'phone', uvMetres: opts.surfaces ? groundUvMetres() : undefined });
  world.add(ground.group);
  if (opts.surfaces) dressMarket(world, ground.group, town, opts.surfaces);
  const info = { roles: {}, doors: [], balcony: { ...C.balcony }, buildings: [], wall: { ...town.perimeter }, retaining: town.retaining, stashes: [], vehicles: [], signs: [] };
  for (const p of town.data.places) (info.roles[p.role ?? 'shell'] ??= []).push(p.key);
  // each building on its own materials
  const roleOf = new Map(town.data.places.map((p) => [p.key, p.role ?? 'shell']));
  for (const pl of town.plan.places) {
    const lot = town.plan.lots.find((l) => l.id === pl.lot), bl = lot?.building; if (!bl) continue;
    const built = buildBuilding(bl.spec, buildingMaterials(C, opts.surfaces, STREETS.washes[(info.buildings.length * 7) % STREETS.washes.length]), TOWN3D.seed + info.buildings.length, { device: 'phone' });
    const g = new THREE.Group(); g.add(built.group); g.position.set(bl.x, bl.y, bl.z); g.rotation.y = bl.heading;
    if (opts.surfaces) { const pen = shapePen((bl.spec.seed ?? C.seed) * 7919); dressFacade(pen, built, bl.spec); const F = pen.shapes(THREE); for (const [k, rough] of [['solid', 0.82], ['glass', 0.16]]) if (F[k]) { const m = new THREE.Mesh(F[k], new THREE.MeshStandardMaterial({ vertexColors: true, roughness: rough })); m.name = `facade_${k}`; m.receiveShadow = k === 'solid'; g.add(m); } } // sides, back and eaves
    const a = built.signAnchor;
    if (a?.shown && typeof document !== 'undefined') { // the engine says where the lettering goes; the game draws it
      const s = makeSign(a.text, a.w, a.h, hex(a.board ?? 0x1b1a19), hex(a.color ?? 0xf4e7c2));
      s.position.set(a.x, a.y, a.z); s.rotation.y = a.heading ?? 0; g.add(s);
    }
    const key = pl.id, role = roleOf.get(key) ?? 'shell';
    { const d = built.door; if (d) info.doors.push({ key, x: bl.x + d.x * Math.cos(bl.heading) + d.z * Math.sin(bl.heading) - off, z: bl.z - d.x * Math.sin(bl.heading) + d.z * Math.cos(bl.heading) - off, heading: d.heading + bl.heading, width: d.width ?? 1.4 }); } // the street door, game metres, heading = outward
    if (role === 'residence') {
      const bg = balcony(built, C); bg.position.copy(g.position); bg.rotation.copy(g.rotation); world.add(bg); info.balconyGroup = bg; info.balconyPiece = bg.userData.piece; info.balconyBase = bl.y; const way = openBalconyDoor(g, built.door, C.balcony.floorY, bl.spec.footprint); g.add(way.frame, way.recess, way.flank); info.balconyDoor = way; // its own group: the house fades when it is in the way, the floor you stand on does not
      const d = built.door, nx = Math.sin(d.heading), nz = Math.cos(d.heading), wx = bl.x + d.x * Math.cos(bl.heading) + d.z * Math.sin(bl.heading), wz = bl.z - d.x * Math.sin(bl.heading) + d.z * Math.cos(bl.heading);
      const hd = d.heading + bl.heading, ox = Math.sin(hd), oz = Math.cos(hd);
      info.balconySpot = { x: wx - off + ox * C.balcony.depth / 2, z: wz - off + oz * C.balcony.depth / 2, y: C.balcony.floorY, heading: hd };
    }
    world.add(g);
    const r = lot.rect;
    info.buildings.push({ key, rect: [r.minX - off, r.minZ - off, r.maxX - off, r.maxZ - off], h: built.footprint.height, group: g });
  }
  // the gate, corner towers, the execution post, the vehicles: one merged mesh of boxes
  const B = createBuilder(), P = town.perimeter, W = P.height;
  const gx = P.gate.x, gw = P.gate.width, z0 = P.z0;
  const breach = breachAt(town, opts.entry, C); info.wall.breach = breach; info.breach = breach;
  if (breach) { const Q = C.perimeter.breach, vert = breach.side === 'east' || breach.side === 'west'; B.block((breach.a.x + breach.b.x) / 2, 0, (breach.a.z + breach.b.z) / 2, vert ? P.thickness : Q.width, Q.height, vert ? Q.width : P.thickness, Q.color); }
  for (const [x, z] of [[P.x0, P.z0], [P.x1, P.z0], [P.x1, P.z1], [P.x0, P.z1]]) tower(B, x, z, W, C);
  for (const s of [-1, 1]) { const x = gx + s * (gw / 2 + 1.4); B.block(x, 0, z0, 2.8, W + C.gate.towerExtra, 2.8, C.tower.color); B.block(x, W + C.gate.towerExtra, z0, 3.3, 0.6, 3.3, C.tower.cap); flag(B, x, W + C.gate.towerExtra + 0.6, z0, C, 3); }
  B.block(gx, W + 1.2, z0, gw + 0.4, C.gate.lintel, 1.6, C.tower.cap);
  const post = town.where('execution_post'), line = town.where('execution_firing_line');
  B.cyl(post.x, 0, post.z, 0.16, 0.14, C.post.height, C.post.color, 6);
  B.flat(line.x - 3, line.z - 0.08, line.x + 3, line.z + 0.08, 0.05, '#f4f0e6');
  const truck = town.where('truck'), stop = town.where('convoy_stop');
  const spots = [{ kind: 'truck', x: truck.x + 3.2, z: truck.z + 2, ry: 0 }, { kind: 'jeep', x: stop.x - 3.4, z: stop.z + 1.5, ry: 0.15 }]; // the engine's 1924 truck and tourer (street kit, procedural)
  for (const v of buildVehicles(THREE, { THREE, mergeGeometries }, spots.map((q) => ({ ...q, kind: q.kind === 'jeep' ? 'car' : q.kind, y: town.surfaceY(q.x, q.z) })))) group.add(v.group);
  info.gate = { towers: [gx - (gw / 2 + 1.4), gx + (gw / 2 + 1.4)], z: z0, height: W + C.gate.towerExtra }; // the gate's two flag-pole towers (x), the wall's z
  info.vehicles = spots.map(({ kind, x, z }) => ({ kind, x, z }));
  { const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }), o = B.mesh(m); if (opts.surfaces) { boxUV(o.geometry, 3.2); opts.surfaces.bind(m, 'painted_plaster_wall', { tint: '#ffffff', gain: 1.1, slot: 'gate' }); } group.add(o); } // the gate and the corner towers
  if (typeof document !== 'undefined') {
    const sign = makeSign(C.gate.sign, gw - 0.4, 1.0); sign.position.set(gx, W + 1.9, z0 + 0.82); group.add(sign);
    const sb = sign.clone(); sb.position.z = z0 - 0.82; sb.rotation.y = Math.PI; group.add(sb);
  }
  // props: checkpoint, sentry boxes, sandbags, flagpole, the stashes, wire on the wall top (3D_engine 1924 props)
  for (const o of town.objects) if (town.data.stashes?.[o.id]) info.stashes.push({ id: o.id, kind: town.data.stashes[o.id].kind, x: o.x, z: o.z });
  const plainKinds = (kinds) => mergedProps(townObjects(town.data, town.U).filter((o) => kinds.includes(o.kind)).map((o) => ({ ...o, y: town.surfaceY(o.x, o.z) }))), swapped = ['sentry_box', 'checkpoint_barrier', 'flagpole'];
  for (const k of swapped) { const g = plainKinds([k]); g.name = `plain_${k}`; group.add(g); } // on their own: finer ones take their place when you are near (outdoor.js)
  group.add(mergedProps([...townObjects(town.data, town.U).filter((o) => !['bushes', 'sandbag_wall', ...swapped].includes(o.kind)).map((o) => ({ ...o, y: town.surfaceY(o.x, o.z) })), ...wireRuns(town.data).filter((w) => !inBreach(breach, w, C)).map((w) => ({ kind: 'barbed_wire', ...w }))]));
  group.userData.info = info;
  return { group, info, ground };
}

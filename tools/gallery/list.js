// Lane UC's gallery (3D_engine tools/gallery): every room and building of the town, turnable, with the walls nearest you cut away; the staircase; and every piece of
// furniture on its own. Built by scripts/gallery.mjs; the pictures and the pages stay out of the repo.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { allRooms, buildRooms, ROOMS } from '../../src/render/rooms.js';
import { fineArt, fineJobs, fineSurfaces, hallJobs, wear } from '../../src/render/fine_rooms.js';
import { createShelf, pictureOf } from '../../src/render/streaming.js';
import { ROOM_LIGHT_BYTES, ROOM_SURFACE_BYTES } from '../../src/render/room_bytes.js';
import { SURFACE_BYTES } from '../../src/render/surface_bytes.js';
import { createSurfaces, STREETS } from '../../src/render/surfaces.js';
import { bufferOf, bytesOf } from '../../src/render/assets.js';
import { createBaked, splitFurniture } from '../../src/render/baked.js';
import { BAKED_BYTES } from '../../src/render/baked_bytes.js';
import { buildHall } from '../../src/render/house_view.js';
import { buildingMaterials, makeSign, TOWN3D } from '../../src/render/town3d.js';
import { buildFountain } from '../../src/render/town_fx.js';
import { makeTown } from '../../src/town/world.js';
import { TOWN_ROOMS, TOWN_ROOM_NAMES } from '../../src/town/town_rooms.js';
import { shapePen } from '../../vendor/3d_engine/shape_pen.js';
import { buildBuilding } from '../../vendor/3d_engine/buildings.js';
import { boxUV } from '../../vendor/3d_engine/box_uv.js';
import { dressFacade } from '../../vendor/3d_engine/kits/street_1924/facades.js';
import { marketStalls } from '../../vendor/3d_engine/kits/street_1924/market.js';
import { HELD, heldThing } from '../../vendor/3d_engine/kits/street_1924/held.js';
import { ART, FURNITURE_SLOTS, hangPictures, PIECES } from '../../vendor/3d_engine/kits/street_1924/rooms/furniture.js';
import { roomMaterial } from '../../vendor/3d_engine/kits/street_1924/rooms/index.js';
import DATA from '../../data/town.json' with { type: 'json' };

const NAMES = { tribunal: 'Tribunal', jail: 'Jail', dining: "General's dining room", kitchen: "General's kitchen", telegraph: 'Telegraph office', barracks: 'Barracks', cards: 'Card room', quarters: "General's quarters", bank: 'First Savings Bank', diner: 'Lucky Star Diner', club: 'Blue Note Club', church: "St. Brigid's", ironworks: 'Ironworks', ...Object.fromEntries(Object.entries(TOWN_ROOMS).filter(([, r]) => r.kind === 'home').map(([k, r]) => [k, TOWN_ROOM_NAMES[r.rooms[0]]])) };
const words = (s) => s.replaceAll('_', ' ').replace(/^./, (c) => c.toUpperCase()), text = new TextDecoder(), triangles = (o) => { let t = 0; o.traverseVisible((m) => { if (m.isMesh) t += ((m.geometry.index ?? m.geometry.attributes.position).count / 3) * (m.count && m.isInstancedMesh ? m.count : 1); }); return t; };
const shelf = createShelf(THREE, ROOM_SURFACE_BYTES), baked = createBaked({ assets: BAKED_BYTES, bufferOf, pictureOf }); let env = null;
const mirror = (r) => { if (!env) { const pm = new THREE.PMREMGenerator(r); env = pm.fromScene(new RoomEnvironment(), 0.04).texture; pm.dispose(); } return env; };
async function lightOf(p) { const B = ROOM_LIGHT_BYTES[p], [image, way, json] = await Promise.all([pictureOf(B.image), pictureOf(B.way), bytesOf(B.json)]); return { image, way, json: JSON.parse(text.decode(json)) }; }

/** A room in full, as the game draws it, standing at the origin; the walls between you and it are cut away as you turn it. */
function room(key) {
  const R0 = allRooms()[key]; return { id: `room_${key}`, name: NAMES[key] ?? words(key), group: ROOMS.rooms[key] ? "Rooms in the story" : 'Other buildings, inside', size: `${R0.size[0]} x ${R0.size[1]} m`, build: async ({ renderer, camera }) => {
    renderer.localClippingEnabled = true; const R = buildRooms(ROOMS, { lazy: true }), g = R.build(key); R.stand(key, { x: 0, z: 0, turn: 0, y: 0 }); const names = [...fineSurfaces(key), ...fineArt(key)], [light, ...sheets] = await Promise.all([lightOf(key), ...names.map((n) => shelf.take(n))]), M = Object.fromEntries(names.map((n, i) => [n, sheets[i]]));
    const full = R.rooms[key], has = baked.has(key), part = has ? { ...full, furniture: splitFurniture(key, full.furniture).stay } : full; if (has) await baked.load(key); let out, B = null; for (const j of fineJobs({ key, g, room: part, maps: (n) => M[n], light, env: mirror(renderer), cut: R.cut })) out = j(); for (const q of out.swap) q.was = q.mesh.material; out.show(); if (has) { for (const o of g.children) if (/^kit_(wood|metal)$/.test(o.name) && !out.swap.some((q) => q.mesh === o)) o.visible = false; B = baked.steps(key, full, { light: () => out.lights[0], env: mirror(renderer), cut: R.cut }); for (const j of B.steps) j(); B.group.visible = true; g.add(B.group); } g.visible = true; g.traverse((o) => { if (o.isLight) o.visible = false; }); const n = triangles(g);
    return { object: g, az: 24, focus: [0, 1.1, 0], radius: Math.hypot(...R0.size) * 0.47, info: `${Math.round(n).toLocaleString('en-US')} triangles`, el: 34, update: () => R.view(key, camera.position), dispose() { B?.dispose(); if (has) baked.give(key); out.dispose(); for (const k of names) shelf.give(k); } };
  } };
}
const stairs = { id: 'staircase', name: 'The staircase, hall and landing', group: "Rooms in the story", size: '11.5 x 7 m, 5 m up', build: async ({ renderer }) => {
  const { group } = buildHall(), names = fineSurfaces('hall'), [low, up, ...sheets] = await Promise.all([lightOf('hall_low'), lightOf('hall_up'), ...names.map((n) => shelf.take(n))]), M = Object.fromEntries(names.map((n, i) => [n, sheets[i]])); renderer.localClippingEnabled = true;
  const cut = [new THREE.Plane(new THREE.Vector3(1, 0, 0), 1e6), new THREE.Plane(new THREE.Vector3(0, 0, 1), 1e6), new THREE.Plane(new THREE.Vector3(0, -1, 0), 8.0)]; let out; for (const j of hallJobs({ g: group, maps: (n) => M[n], lights: { hall_low: low, hall_up: up }, env: mirror(renderer), cut })) out = j(); for (const q of out.swap) q.was = q.mesh.material; out.show();
  const box = new THREE.Box3().setFromObject(group), c = box.getCenter(new THREE.Vector3()), h = box.getSize(new THREE.Vector3()).multiplyScalar(0.5); let cam = null;
  return { object: group, az: -20, el: 26, focus: [c.x, 3.6, c.z], radius: 6.6, info: `${Math.round(triangles(group)).toLocaleString('en-US')} triangles`, update() { cam ??= window.__viewer?.camera; }, watch(p) { const ex = p.x - c.x, ez = p.z - c.z, sx = Math.sign(ex) || 1, sz = Math.sign(ez) || 1; cut[0].normal.set(-sx, 0, 0); cut[0].constant = Math.abs(ex) > h.x - 0.3 ? sx * c.x + h.x - 0.4 : 1e6; cut[1].normal.set(0, 0, -sz); cut[1].constant = Math.abs(ez) > h.z - 0.3 ? sz * c.z + h.z - 0.4 : 1e6; }, dispose() { out.dispose(); for (const k of names) shelf.give(k); } };
} };
const watching = (it) => ({ ...it, build: async (ctx) => { const o = await it.build(ctx); if (o.watch) { const w = o.watch; o.update = () => w(ctx.camera.position); } return o; } });

const town = makeTown(), kept = town.plan.places.filter((p) => town.plan.lots.find((l) => l.id === p.lot)?.building);
const building = (pl, i) => { const lot = town.plan.lots.find((l) => l.id === pl.lot), spec = lot.building.spec; return { id: `building_${pl.id}`, name: DATA.places.find((p) => p.key === pl.id)?.name ?? spec.name, group: 'Buildings, outside', size: `${spec.footprint.w} x ${spec.footprint.d} m`, build: async () => {
  const surfaces = createSurfaces(THREE, SURFACE_BYTES, undefined, undefined, STREETS), built = buildBuilding(spec, buildingMaterials(TOWN3D, surfaces, STREETS.washes[(i * 7) % STREETS.washes.length]), TOWN3D.seed + i, { device: 'phone' }), g = new THREE.Group(), pen = shapePen(spec.seed * 7919), a = built.signAnchor; g.add(built.group); dressFacade(pen, built, spec);
  for (const [k, geo] of Object.entries(pen.shapes(THREE))) { const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: k === 'glass' ? 0.16 : 0.82 })); m.castShadow = m.receiveShadow = true; g.add(m); }
  if (a?.shown) { const hex = (n) => `#${n.toString(16).padStart(6, '0')}`, s = makeSign(a.text, a.w, a.h, hex(a.board ?? 0x1b1a19), hex(a.color ?? 0xf4e7c2)); s.position.set(a.x, a.y, a.z); s.rotation.y = a.heading ?? 0; g.add(s); }
  await surfaces.ready; return { object: g, az: 32, info: `${Math.round(triangles(g)).toLocaleString('en-US')} triangles`, dispose: () => built.dispose?.() };
} }; };

// a piece on its own: [kind, w, d, h, the room it is dressed for, name, variant of]
const F = [['chair', .44, .44, .9, 'dining', 'Dining chair'], ['chair', .44, .44, .9, 'kitchen', 'Kitchen chair'], ['stool', .36, .36, .74, 'diner', 'Bar stool'], ['stool', .36, .36, .74, 'barracks', 'Wooden stool', 'Bar stool'], ['armchair', .78, .8, .95, 'home', 'Leather armchair'], ['table', 1.4, 2.4, .76, 'dining', 'Dining table, laid'], ['table', 1.08, 1.08, .76, 'card_room', 'Card table, mid-game'], ['table', 1.5, .75, .76, 'telegraph', 'Telegraph set'], ['table', 1.3, .9, .76, 'quarters', 'Map table'], ['table', .8, .8, .76, 'kitchen', "Cook's table"], ['table', 1.4, .75, .76, 'barracks', 'Mess table'], ['table', .8, .8, .76, 'bar', 'Club table'], ['table', .8, .8, .76, 'home', 'Table for two'],
  ['desk', 1.9, .95, .78, 'quarters', "General's desk"], ['desk', 1.4, .7, .76, 'office', 'Office desk'], ['judge_bench', 2.6, .7, 1.15, 'tribunal'], ['witness_box', .8, .8, 1, 'tribunal'], ['dock', 1.3, .06, 1, 'tribunal'], ['rail', 4.35, .06, .95, 'tribunal', 'Court rail'], ['bench', 2, .55, 1.05, 'tribunal', 'Court bench'], ['bench', 1.2, .55, 1.05, 'diner', 'Diner booth'], ['bench', 2, .8, .9, 'workshop', 'Workbench'], ['pew', 3.5, .55, .95, 'church'], ['altar', 1.6, .7, 1, 'church'], ['lectern', .5, .4, 1.15, 'church'], ['flag', .3, .3, 2.1, 'quarters', 'Flag on a stand'],
  ['wardrobe', 1, .6, 2, 'quarters'], ['wardrobe', 1, .6, 2, 'kitchen', 'Pantry cupboard'], ['screen', 1.5, .35, 1.8, 'dining', 'Folding screen'], ['bars', 2.3, .06, 2.4, 'jail', 'Cell bars'], ['cot', 1.9, .75, .52, 'jail', 'Cell cot'], ['bucket', .32, .32, .32, 'jail'], ['cabinet', .5, .6, 1.32, 'office', 'Filing cabinet'], ['sideboard', 1.8, .45, .9, 'dining'], ['stove', 1.1, .65, .85, 'kitchen', 'Kitchen range'], ['stove', .75, .6, .85, 'home', 'Home stove'], ['counter', 2, .6, .9, 'kitchen', 'Kitchen counter'], ['counter', 3.3, .55, 1.05, 'telegraph', 'Counter with a brass grille'], ['counter', 3, .6, 1.08, 'bar', 'Bar counter'], ['backbar', 3, .55, .95, 'diner', 'Diner back counter'],
  ['shelf', 2, .35, 1.8, 'kitchen', 'Kitchen shelves'], ['shelf', 2.4, .3, 2, 'bar', 'Bottle shelves'], ['shelf', .9, .3, 1.9, 'home', 'Bookshelf'], ['sink', .9, .55, .85, 'kitchen'], ['crates', .7, .7, 1.1, 'kitchen', 'Stacked crates'], ['chest', .9, .45, .5, 'home'], ['dresser', 1.15, .45, .95, 'home', 'Dresser and mirror'], ['washstand', .7, .42, .82, 'home'], ['pigeonholes', 1.9, .45, 2.1, 'telegraph'], ['bunk', .85, 1.95, 1.77, 'barracks', 'Army bunk'], ['lockers', 1.88, .5, 1.8, 'barracks'], ['rifle_rack', 1.5, .36, 1.3, 'barracks'], ['bed', 2.05, 1.7, .6, 'quarters', "General's bed"], ['bed', 1, 2, .55, 'home', 'Single bed'], ['stage', 4, 1.83, .45, 'bar', 'Club stage'], ['vault', 1.4, .2, 2, 'office', 'Bank vault'], ['press', 1.6, 1.2, 1.6, 'office', 'Printing press'], ['machine', 2.1, 1.4, 1.7, 'workshop', 'Belt-driven lathe'], ['trolley', .7, .45, .8, 'balcony', 'Drinks trolley']];
async function materials(pen, renderer) { const out = {}; for (const slot of Object.keys(pen.S)) { const f = FURNITURE_SLOTS[slot], maps = f.tex ? await shelf.take(f.tex) : null, m = roomMaterial(THREE, f, maps); m.vertexColors = !f.glass; if (f.glass) { m.opacity = 0.34; } m.envMap = mirror(renderer); out[slot] = m; } return out; }
async function drawn(pen, renderer) { const g = new THREE.Group(), M = await materials(pen, renderer); for (const [k, geo] of Object.entries(pen.shapes(THREE))) { const m = new THREE.Mesh(geo, M[k]); m.castShadow = k !== 'clear'; m.receiveShadow = true; g.add(m); } return { object: g, dispose() { for (const k of Object.keys(pen.S)) if (FURNITURE_SLOTS[k].tex) shelf.give(FURNITURE_SLOTS[k].tex); g.traverse((o) => o.geometry?.dispose()); } }; }
const pieceTris = (draw) => { const p = shapePen(7); draw(p); return Math.round(p.triangles); };
const furniture = F.map(([k, w, d, h, r, name, variantOf], i) => { const draw = (p) => PIECES[k](p, w, d, h, { room: r, ceiling: 2.6 }); return { id: `piece_${i}_${k}`, name: name ?? words(k), group: 'Furniture', variantOf, size: `${w} x ${d} x ${h} m`, get tris() { return pieceTris(draw); }, build: async ({ renderer }) => { const p = shapePen(7); draw(p); return { ...(await drawn(p, renderer)), az: 28 }; } }; });
const pictures = Object.keys(ART.at).map((n) => { const [, , pw, ph] = ART.at[n], kind = Object.entries(ART.kinds).find(([, l]) => l.includes(n))[0], h = kind === 'landscape' ? 0.8 : 1, w = h * pw / ph; return { id: `picture_${n}`, name: { general: 'Portrait of the general', colonel: 'Portrait of the colonel', major: 'Portrait of the major', volcano: 'The volcano', river: 'The river', dusk: 'Dusk', map: 'Map of the province', order: 'Order', warning: 'Warning' }[n], group: 'Pictures and rugs', build: async ({ renderer }) => { const p = shapePen(1); hangPictures(p, { w: 4, d: 0.3, h: 3 }, { pictures: [{ wall: 'back', u: 0, y: 0.75, kind, of: n, w, h }] }); return { ...(await drawn(p, renderer)), az: 12, el: 4 }; } }; });
const rug = { id: 'rug', name: 'Woven rug', group: 'Pictures and rugs', size: '3 x 2 m', build: async ({ renderer }) => { const p = shapePen(1); hangPictures(p, { w: 8, d: 8, h: 3 }, { rugs: [{ x: 0, z: 0, w: 3, d: 2 }] }); return { ...(await drawn(p, renderer)), az: 20, el: 48 }; } };
const street = [
  { id: 'market', name: 'Market stalls', group: 'Street', build: async () => { const s = createSurfaces(THREE, SURFACE_BYTES), m = marketStalls(THREE, { mergeGeometries }, [0, 1, 2].map((i) => ({ x: i * 3.6 - 3.6, z: 0, heading: 0, roof: 0.1 + i * 0.35 }))); s.bind(m.wood, 'worn_planks', { tint: '#ffe9cf', gain: 2.6 }); await s.ready; return { object: m.group, info: `${Math.round(m.triangles).toLocaleString('en-US')} triangles`, az: 24 }; } },
  { id: 'fountain', name: 'Plaza fountain', group: 'Street', build: async ({ renderer }) => { const s = createSurfaces(THREE, SURFACE_BYTES), o = town.objects.find((q) => q.id === 'plaza_fountain') ?? DATA.objects.find((q) => q.id === 'plaza_fountain'), f = buildFountain([{ ...o, x: 0, y: 0, z: 0 }], renderer, undefined, s); await s.ready; return { object: f.group, az: 30, el: 24 }; } },
];
const held = Object.keys(HELD).map((n) => ({ id: `held_${n}`, name: words(n), group: 'Things people hold', build: async ({ renderer }) => { const g = heldThing(THREE, shapePen(1), n); g.traverse((o) => { if (o.isMesh) o.material.envMap = mirror(renderer); }); const b = new THREE.Box3().setFromObject(g); g.position.y -= b.min.y; const w = new THREE.Group(); w.add(g); return { object: w, az: 35 }; } }));
void boxUV; void wear;

export const items = [...Object.keys(ROOMS.rooms).map(room), watching(stairs), ...Object.keys(TOWN_ROOMS).map(room), ...kept.map(building), ...street, ...furniture, ...pictures, rug, ...held];

// The baked furniture (3D_engine kits/street_1924/base: modelled, with its wear and grain baked in) in the story's rooms. It comes only when you are about to
// walk in, takes the place of the drawn pieces it stands for, and goes again when you are away; the drawn ones (fine_rooms.js) are what you see till then.
// Where things stand, and where people walk, is unchanged: each piece is fitted to the footprint of the one it replaces.
import * as THREE from 'three';
import { SETS } from '../../vendor/3d_engine/kits/street_1924/base/sets/index.js';
import { createPropSets, propItems } from '../../vendor/3d_engine/prop_sets.js';
import { gltfMeshoptBytes } from '../../vendor/3d_engine/asset_urls.js';
import { litByAir } from '../../vendor/3d_engine/room_light.js';
import { detailOf } from './assets.js';
import { outdoorSets } from '../town/outdoor.js';

/**
 * room -> { swap: { a kind of furniture: the item in its place }, add: [small things] }. A kind may be 'chair#0' (the first chair only). fit: false keeps an item's own size.
 * add: { item, on: a kind it stands on, dx, dz, ry } or { item, wall, u, y } or { item, x, z, ry }: metres in the room's frame; never in anyone's way.
 */
export const BAKED = {
  near: 11, // m from the middle of the room
  scale: [0.85, 1.3], asIs: /^(flag|bucket)$/, // how much a piece may be stretched to fit; what never is
  rooms: {
    kitchen: { swap: { table: 'kitchen_table', sink: 'enamel_sink', stove: 'iron_range', crates: 'flour_sacks' },
      add: [{ item: 'knife_board', on: 'table', dx: 0.42, dz: 0.12, ry: 0.4 }, { item: 'copper_stockpot', on: 'counter', dx: -0.5, dz: 0 }, { item: 'soup_tureen', on: 'counter', dx: 0.05, dz: 0.02 }, { item: 'produce_basket', on: 'counter', dx: 0.55, dz: 0 }, { item: 'bell_board', wall: 'left', u: 2.1, y: 1.75 }] },
    dining: { least: 0.52, /* the table is modelled for ten */ swap: { sideboard: 'sideboard', table: 'dining_table', chair: 'dining_chair', wardrobe: 'wardrobe' },
      add: [...[-0.75, 0, 0.75].flatMap((dz) => [{ item: 'place_setting', on: 'table', dx: -0.36, dz, ry: Math.PI / 2 }, { item: 'place_setting', on: 'table', dx: 0.36, dz, ry: -Math.PI / 2 }]), { item: 'candelabra', on: 'table', dx: 0, dz: -0.38 }, { item: 'candelabra', on: 'table', dx: 0, dz: 0.38 }, { item: 'decanter_set', on: 'sideboard', dx: -0.55, dz: 0.05 }] },
    // the town's other buildings (town/town_rooms.js): the pieces one baked piece can stand in for
    bank: { split: { counter: 3 }, /* so many of the item end to end */ swap: { counter: 'bank_counter', vault: 'vault_door', desk: 'clerk_desk', cabinet: 'filing_cabinet' } },
    diner: { swap: { stool: 'bar_stool' } },
    club: { split: { counter: 2 }, swap: { counter: 'bar_counter', stool: 'bar_stool', chair: 'bentwood_chair' } },
    church: { split: { pew: 2 }, drawnShade: ['pew'], /* the drawn pews, much the same size, cast the shade: with the baked ones its light is over its 30 KB */ swap: { altar: 'church_altar', pew: 'church_pew' }, add: [{ item: 'votive_stand', x: -4.5, z: -3.6, ry: Math.PI / 2 }] },
    ironworks: { swap: { bench: 'workbench' }, add: [{ item: 'tool_board', wall: 'back', u: -2.2, y: 1.45 }] },
    quarters: { swap: { desk: 'writing_desk', chair: 'leather_chair', bed: 'canopy_bed', wardrobe: 'wardrobe', cabinet: 'commode' },
      add: [{ item: 'bankers_lamp', on: 'desk', dx: -0.5, dz: -0.08 }, { item: 'humidor', on: 'desk', dx: 0.5, dz: -0.05, ry: -0.2 }, { item: 'ashtray', on: 'desk', dx: 0.3, dz: 0.2 }, { item: 'radio_set', on: 'cabinet', dx: 0, dz: 0 }, { item: 'binoculars', on: 'table', dx: 0.15, dz: 0.05, ry: 0.7 }] },
    cards: { swap: { table: 'card_table', chair: 'bentwood_chair', counter: 'bar_counter' },
      add: [{ item: 'chip_stacks', on: 'table', dx: 0.1, dz: 0.05 }, { item: 'card_hand', on: 'table', dx: -0.12, dz: 0.3 }, { item: 'card_hand', on: 'table', dx: 0.28, dz: -0.22, ry: 2.2 }, { item: 'bottle_row', on: 'counter', dx: -0.6, dz: 0 }] },
    tribunal: { swap: { judge_bench: 'judge_bench', 'chair#0': 'judge_chair', witness_box: 'witness_stand', table: 'clerk_desk', bench: 'courtroom_bench', flag: 'flag_on_stand' },
      add: [{ item: 'office_typewriter', on: 'table', dx: 0, dz: 0 }] },
    jail: { swap: { cot: 'cell_bunk', bucket: 'enamel_bucket', table: 'warden_desk', chair: 'swivel_chair' },
      add: [{ item: 'warden_ledger', on: 'table', dx: 0, dz: 0.08 }, { item: 'oil_lantern', on: 'table', dx: -0.45, dz: -0.1 }, { item: 'oil_lantern_glass', on: 'table', dx: -0.45, dz: -0.1, dy: 0.08 }, { item: 'tin_plate_cup', on: 'table', dx: 0.45, dz: 0 }] },
    barracks: { swap: { bunk: 'army_bunk', rifle_rack: 'rifle_rack', stool: 'wooden_stool' },
      add: [{ item: 'tin_plates', on: 'table', dx: 0.3, dz: 0 }, { item: 'bugle', on: 'table', dx: -0.3, dz: 0.1, ry: 0.5 }] },
    telegraph: { swap: { table: 'operator_desk', pigeonholes: 'pigeonhole_cabinet' },
      add: [{ item: 'telegraph_key', on: 'table', dx: 0.05, dz: 0.15 }, { item: 'telegraph_sounder', on: 'table', dx: 0.3, dz: 0.05 }, { item: 'candlestick_phone', on: 'table', dx: -0.5, dz: 0 }, { item: 'desk_lamp', on: 'table', dx: 0.5, dz: -0.15 }, { item: 'tape_reel', on: 'table', dx: -0.2, dz: -0.05 }] },
  },
};
/** Outdoors: the vehicles at the gate, in place of the plain ones (town3d.js), when you are within `near` m. kind -> the item, and how it is turned to face the same way. */
export const VEHICLES = { set: 'vehicles', near: 48, items: { street_truck: { item: 'army_truck', ry: 0 }, street_car: { item: 'staff_car', ry: 0 } } };
const ITEMS = propItems(SETS);

/** The furniture a room's baked pieces stand in for: pieces -> { stay, go }, each piece of `go` with its item. Pure. */
export function splitFurniture(key, furniture, C = BAKED) {
  const R = C.rooms[key], n = {}, stay = [], go = []; for (const f of furniture) { const i = (n[f.kind] = (n[f.kind] ?? -1) + 1), item = R?.swap[`${f.kind}#${i}`] ?? R?.swap[f.kind]; if (item) go.push({ ...f, item }); else stay.push(f); } return { stay, go };
}
/** The sets of files a room needs. Pure. */
export const bakedSets = (key, C = BAKED) => { const R = C.rooms[key]; return R ? [...new Set([...Object.values(R.swap), ...(R.add ?? []).map((a) => a.item)].map((i) => ITEMS[i].set))] : []; };
export const bakedAssets = (C = BAKED) => [...new Set([...Object.keys(C.rooms).flatMap((k) => bakedSets(k, C)), VEHICLES.set, ...outdoorSets()])].sort();

/** Where each item stands: [{ item, x, y, z, ry, scale: [x, y, z] }] in the room's frame. room: { size, furniture }. Pure. */
export function bakedPlaces(key, room, C = BAKED) {
  const R = C.rooms[key], { stay, go } = splitFurniture(key, room.furniture, C), out = [], clamp = (v) => Math.min(C.scale[1], Math.max(C.scale[0], v)), least = (k, v) => (k === 'table' && R?.least ? Math.max(R.least, Math.min(v, C.scale[1])) : clamp(v)), tops = [...go, ...stay];
  for (const f of go) {
    const [sw, sh, sd] = ITEMS[f.item].size, side = Math.abs(Math.sin(f.heading)) > 0.5, W = f.box.maxX - f.box.minX, D = f.box.maxZ - f.box.minZ, w = side ? D : W, d = side ? W : D, long = d > w * 1.15 !== sd > sw * 1.15 && Math.max(d / w, w / d) > 1.15 && Math.max(sd / sw, sw / sd) > 1.15; // modelled the other way round: turn it
    const sx = least(f.kind, (long ? d : w) / sw), sz = clamp((long ? w : d) / sd), sy = /table|desk|counter|sink/.test(f.kind) && f.top ? clamp(f.top / sh) : 1; f.sy = sy;
    const n = R.split?.[f.kind]; if (n) { const L = long ? d : w, ry = f.heading + (long ? Math.PI / 2 : 0); for (let i = 0; i < n; i++) { const u = ((i + 0.5) / n - 0.5) * L; out.push({ item: f.item, x: f.x + Math.cos(ry) * u, y: 0, z: f.z - Math.sin(ry) * u, ry, scale: [L / n / sw, sy, sz] }); } continue; } // a long counter or pew: several end to end
    out.push({ item: f.item, x: f.x, y: 0, z: f.z, ry: f.heading + (long ? Math.PI / 2 : 0), scale: C.asIs.test(f.kind) ? [1, 1, 1] : [sx, sy, sz] });
  }
  for (const a of R?.add ?? []) {
    if (a.wall) { const [w, d] = [room.size.w, room.size.d], t = 0.14 + ITEMS[a.item].size[2] / 2; const [x, z, ry] = { back: [a.u, -d / 2 + t, 0], front: [a.u, d / 2 - t, Math.PI], left: [-w / 2 + t, a.u, Math.PI / 2], right: [w / 2 - t, a.u, -Math.PI / 2] }[a.wall]; out.push({ item: a.item, x, y: a.y, z, ry, scale: [1, 1, 1] }); continue; }
    const f = a.on ? tops.find((q) => q.kind === a.on) : null; if (a.on && !f) continue; const h = f?.heading ?? 0, c = Math.cos(h), s = Math.sin(h), dx = a.dx ?? 0, dz = a.dz ?? 0;
    out.push({ item: a.item, x: f ? f.x + dx * c + dz * s : a.x, y: (f?.top ?? 0) + (a.dy ?? 0), z: f ? f.z - dx * s + dz * c : a.z, ry: h + (a.ry ?? 0), scale: [1, 1, 1] });
  }
  return out;
}

/** The sets, shared between rooms. assets: { 'kitchen.glb': asset, 'kitchen_color': ... } (baked_bytes.js); bufferOf, pictureOf: assets.js, streaming.js. */
export function createBaked({ assets, bufferOf, pictureOf, C = BAKED }) {
  const get = (u) => { const a = assets[u.split('/').pop()]; if (!a) throw new Error(`no baked file ${u}`); return a; }, held = new Map();
  const props = createPropSets(SETS, { base: '', phone: true, gltf: async (u) => gltfMeshoptBytes(await bufferOf(get(u))), texture: async (u) => { const t = new THREE.Texture(await pictureOf(get(u), detailOf(u))); t.flipY = false; return t; } });
  const sets = (key) => bakedSets(key, C);
  return {
    props, held, has: (key) => !!C.rooms[key] && sets(key).every((s) => assets[`${s}.glb`]),
    hasSet: (s) => !!assets[`${s}.glb`],
    /** Sets by name, shared with whoever else holds them (outdoor.js). */
    async hold(l) { for (const s of l) held.set(s, (held.get(s) ?? 0) + 1); try { await Promise.all(l.map((s) => props.load(s))); } catch (e) { this.letGo(l); throw e; } return l; },
    letGo(l) { for (const s of l) { const n = held.get(s) - 1; if (n > 0) held.set(s, n); else { held.delete(s); props.unload(s); } } },
    load(key) { return this.hold(sets(key)); },
    give(key) { this.letGo(sets(key)); },
    hasVehicles: () => !!assets[`${VEHICLES.set}.glb`],
    /** The gate's vehicles, standing where the plain ones do. plain: those groups, by name. */
    vehicles(plain, env) { const G = new THREE.Group(); G.name = 'baked_vehicles'; for (const o of plain) { const v = VEHICLES.items[o.name], q = props.make(v.item, { gone: false }); q.position.copy(o.position); q.rotation.y = o.rotation.y + v.ry; q.traverse((m) => { if (m.isMesh) { m.material.envMap = env; m.material.envMapIntensity = 0.28; m.material.needsUpdate = true; } }); G.add(q); } return G; },
    /** Steps that build a room's pieces into one group. light(): the room's own (fine_rooms.js), so they are lit as everything else there is. */
    steps(key, room, { light, env, cut }) {
      const G = new THREE.Group(), mats = new Map(); G.name = 'baked'; G.visible = false;
      const own = (m) => { if (!mats.has(m)) { const q = m.clone(); q.onBeforeCompile = m.onBeforeCompile; q.customProgramCacheKey = m.customProgramCacheKey; q.envMap = env; if (cut) q.clippingPlanes = cut; mats.set(m, q.transparent ? q : litByAir(q, light())); } return mats.get(m); };
      return { group: G, materials: mats, steps: bakedPlaces(key, room, C).map((p) => () => { const o = props.make(p.item, { shadow: false }); o.position.set(p.x, p.y, p.z); o.rotation.y = p.ry; o.scale.set(...p.scale); o.traverse((q) => { if (q.isMesh) { q.material = own(q.material); q.receiveShadow = false; } }); G.add(o); }),
        dispose() { G.removeFromParent(); for (const m of mats.values()) m.dispose(); } };
    },
  };
}

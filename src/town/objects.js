// The props in the town as data: the occupied-town pieces (data/town.json `objects`) and the body stashes in the open,
// with the footprints and solidity of 3D_engine's 1924 props (kits/1924/props.js PROPS, PROP_SOLID). Pure: no three.js.
// The walk grid blocks the solid ones by footprint; the renderer draws the same list, so what you walk round is what
// you see. When the town moves onto the engine's planTown these go into the spec's `objects` unchanged.
import { PROPS, PROP_SOLID } from '../../vendor/3d_engine/kits/1924/props.js';
import { STREET_PROPS } from '../../vendor/3d_engine/kits/street_1924/props.js';
import { yardKinds, yardList } from './outdoor.js';

/** The street kit props the game places: object kind -> the kit's prop name (src/render/street_kit.js draws them; the footprints are the kit's). */
export const STREET_KINDS = { st_lamp: 'street_lamp', st_bench: 'bench', st_trash: 'trash_can', st_crate: 'crate', st_drum: 'drum', st_stove: 'barrel_stove' };
export const STREET_CART = { footprint: [1.9, 4.6], height: 1.7 }; // a parked cart with its horse in the shafts (m)
const streetKinds = () => Object.fromEntries(Object.entries(STREET_KINDS).map(([k, n]) => { const P = STREET_PROPS.props[n]; return [k, { own: true, footprint: [P.size[0], P.size[2]], height: P.size[1], solid: P.solid }]; }));

export const OBJECTS = {
  stash: { crate: { kind: 'stash_crate_big' }, bushes: { kind: 'bushes' }, closet: { kind: 'closet' } }, // outdoor stash kinds -> object kind
  // the game's own object kinds (engine.js registers them): drawn as `prop` at `scale` (a crate you can hide a body in)
  custom: {
    stash_crate_big: { prop: 'stash_crate', scale: 1.5, footprint: [1.2, 1.2], height: 1.2, solid: true },
    line_post: { own: true, footprint: [0.3, 0.3], height: 2.5, solid: true }, // a washing-line post (src/render/town_fx.js draws the post, the rope and the washing)
    // the garrison's own pieces: drawn by src/render/courtyard.js on 3D_engine's kits/1924/regime_dressing.js
    salute_cannon: { own: true, footprint: [1.4, 2.4], height: 1.2, solid: true }, ammo_stack: { own: true, footprint: [1.95, 0.6], height: 0.7, solid: true }, string_pole: { own: true, footprint: [0.2, 0.2], height: 4.6, solid: true }, firing_wall: { own: true, footprint: [6, 0.35], height: 2.6, solid: true },
    ...streetKinds(),
    ...yardKinds(), // the yards' pieces (outdoor.js; drawn by src/render/outdoor.js)
    st_cart: { own: true, ...STREET_CART, solid: true }, // a parked horse cart
    fountain: { own: true, footprint: [3, 3], height: 0.9, solid: true }, // the plaza fountain: drawn by src/render/town_fx.js (stone basin and water), not an engine prop; solid, so the walk grid goes round it, and low enough to see over
  },
  wire: { run: 2.0 }, // barbed_wire is a 2 m run
  sightH: 1.4, // m: a solid prop this tall or taller blocks sight (a sentry box, a closet, a flagpole); sandbags, crates and the barrier arm don't
};

/** One placed prop: { id, kind, x, z, heading, scale, w, d, h, solid } (metres). */
function placed(id, kind, x, z, heading = 0, scale = 1) {
  const K = OBJECTS.custom[kind];
  if (K) return { id, kind, prop: K.prop, own: !!K.own, x, z, heading, scale: K.scale ?? 1, w: K.footprint[0], d: K.footprint[1], h: K.height, solid: K.solid };
  const P = PROPS[kind]; if (!P?.size) throw new Error(`town object ${id}: unknown prop ${kind}`);
  const [w, h, d] = P.size;
  return { id, kind, prop: kind, x, z, heading, scale, w: w * scale, d: d * scale, h: h * scale, solid: PROP_SOLID[kind] ?? true };
}

/** Every prop in the open town: the occupied-town list, then the outdoor stashes (a stash's `at` is in map cells). Game frame (metres). */
export function townObjects(data, U) {
  const out = (data.objects?.list ?? []).map((o, i) => placed(o.id ?? `object_${i + 1}`, o.kind, o.at[0], o.at[1], o.heading ?? 0, o.scale ?? 1));
  for (const q of yardList()) out.push(placed(q.id, q.kind, q.at[0], q.at[1], q.heading));
  for (const [id, st] of Object.entries(data.stashes ?? {})) {
    if (id.startsWith('$') || !st.at) continue; // room stashes are the rooms' wardrobes and cupboards
    const m = OBJECTS.stash[st.kind]; if (!m) continue;
    out.push(placed(id, m.kind, st.at[0] * U, st.at[1] * U, st.heading ?? 0, m.scale));
  }
  return out;
}

/** Barbed wire along the wall tops: [{ x, z, heading, y }] one per 2 m run (metres), the gate gap left out by the data. */
export function wireRuns(data, C = OBJECTS.wire) {
  const out = [], y = data.wallWire?.y ?? 4.9;
  for (const r of data.wallWire?.runs ?? []) {
    const dx = r.to[0] - r.from[0], dz = r.to[1] - r.from[1], len = Math.hypot(dx, dz), n = Math.max(1, Math.floor(len / C.run));
    for (let i = 0; i < n; i++) { const t = (i + 0.5) / n; out.push({ x: r.from[0] + dx * t, z: r.from[1] + dz * t, heading: Math.atan2(dx, dz) + Math.PI / 2, y }); }
  }
  return out;
}

/** The axis-aligned rect [x0, z0, x1, z1] a solid prop covers, turned by its heading. */
export function solidRect(o) {
  const c = Math.abs(Math.cos(o.heading)), s = Math.abs(Math.sin(o.heading)), hx = (o.w * c + o.d * s) / 2, hz = (o.w * s + o.d * c) / 2;
  return [o.x - hx, o.z - hz, o.x + hx, o.z + hz];
}

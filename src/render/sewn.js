// Sewn clothes (3D_engine garments.js, kits/1924/outfits.js): clothes cut from patterns and draped as cloth, over the drawn-on ones
// everybody starts in. None of it is in the start-up download: once the game runs, each outfit's middle level comes when somebody
// near you wears it, is made ready off screen, and only then does he change; its near level comes when someone in it is close.
// An outfit with no sewn cap keeps the old one's.
import { readClothes } from '../../vendor/3d_engine/garments.js';
import { outfits as sewn1924 } from '../../vendor/3d_engine/kits/1924/outfits.js';

export const SEWN = {
  /** The game's outfit key -> the kit's set. recolor: J's rank colours where the set's own differ (private: green). */
  sets: { hero: { set: 'hero' }, prisoner: { set: 'prisoner' }, private: { set: 'private', recolor: { '#6b6e4e': '#56693f', '#626548': '#4c5d38' } }, sergeant: { set: 'sergeant' }, colonel: { set: 'colonel' }, general: { set: 'general' },
    chef: { set: 'chef' }, line_cook: { set: 'line_cook' }, server: { set: 'waiter' }, bus_boy: { set: 'bus_boy' } },
  first: 'hero', // before anything else that streams
  id: 'sewn:', // before an outfit key, when the clothes worker is asked for it
  near: 70, close: 25, // m to the nearest wearer at which his clothes are asked for, and their near level
};
export const WORN = Object.values(SEWN.sets).map((s) => sewn1924.sets[s.set]);
export const isSewn = (key) => !!SEWN.sets[key];

const recoloured = (looks, map) => { if (!map) return looks; const f = (v) => (typeof v === 'string' ? map[v] ?? v : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, f(x)])) : v); return f(looks); };
/** The sewn set an outfit key wears: { key, wear, looks, marks }. Pure. */
export function sewnSet(key, C = SEWN) { const s = C.sets[key], d = s && sewn1924.sets[s.set]; return d ? { key, wear: d.wear, looks: recoloured(d.looks, s.recolor), marks: d.marks } : null; }

/** The sewn outfit with the cap of the old one (its badge drawn in the same picture as the marks). */
export function withCap(outfit, old) {
  if (!old?.pieces || old.headwear === 'none' || (outfit.headwear ?? 'none') !== 'none') return outfit; // a sewn cap of its own
  return { ...outfit, headwear: old.headwear, atlas: (n) => [...outfit.atlas(n), ...(old.atlas?.(n) ?? [])], prints: (cells) => Object.fromEntries(Object.entries(cells).filter(([k]) => /^m\d+$/.test(k))),
    pieces: (...a) => old.pieces(...a).filter((p) => p.bone === 'Head') };
}

/**
 * The page's (or the clothes worker's) sewn clothes. files: { name: asset } (clothes_bytes.js); read(asset) -> ArrayBuffer.
 * load(key, { near }): its middle and far levels, or its near one too; then outfit(key, old). let go of the near one with unload(key).
 */
export function createSewn(assets, files, read, { textures } = {}) {
  let list = null, clothes = null; const get = (p) => { const f = files[p.split('/').pop()]; if (!f) throw new Error(`no clothes file ${p}`); return read(f); };
  return {
    async load(key, { near = false } = {}) { clothes = await (list ??= readClothes(assets, { path: 'clothes', read: get, ...(textures === false ? { textures: false } : {}) })); await clothes.load(sewnSet(key).wear, { near }); return clothes; },
    outfit: (key, old = null) => withCap(clothes.outfit(sewnSet(key)), old),
    /** Does this build carry the near level's files? (The one-file page leaves them out.) */
    fine: (key) => sewnSet(key).wear.every((n) => files[`${n}_near.bin`]),
    hasNear: (key) => !!clothes?.hasNear(sewnSet(key).wear),
    /** Its near level's maps, to send to the GPU before anyone is drawn in them. */
    maps: (key) => [...new Set(sewnSet(key).wear.map((n) => clothes.garment(n).sheet))].flatMap((q) => [q.a, q.b]).filter(Boolean),
    /** Let go of an outfit's near level: only the garments nobody in `kept` (other outfit keys) still wears near. */
    unload(key, kept = []) { const keep = new Set(kept.flatMap((k) => sewnSet(k).wear)); clothes?.unloadNear(sewnSet(key).wear.filter((n) => !keep.has(n))); },
  };
}

// Pictures in memory (J's iPhone, 2026-12-23: the town went black). A decoded picture is as big as the texture made from it, and iOS keeps both in the same
// process: too much and it takes the graphics away, and with them every decoded picture. So: a picture is let go of as soon as the GPU has it, and what it was
// decoded from (its compressed file) is kept, so all of them can be put back if the graphics are ever lost.
export const PICTURES = {
  everyS: 1, perSweep: 24, // how often to look for pictures the GPU has, and how many to let go of at once
  personPx: 768, // a townsperson's clothes and face, all on one picture
  atOnce: 4, // how many are decoded together when they are put back
  detailPx: 512, // a prop's or a horse's bumps and roughness: a phone shows no more of them than this; its colours keep their full size
};
const from = new WeakMap(); // decoded picture -> how to decode it again

/** Every picture decoded from a file from now on is remembered with its file. Once, before anything loads. on: where createImageBitmap lives (tests pass their own). */
export function rememberPictures(on = globalThis) {
  const native = on.createImageBitmap; if (!native || native.remembers) return; const make = native.bind(on);
  on.createImageBitmap = async (src, ...a) => { const im = await make(src, ...a); if (src instanceof Blob) from.set(im, () => on.createImageBitmap(src, ...a)); return im; }; on.createImageBitmap.remembers = true;
}

/** A picture no wider than px. Decoded whole, then scaled: the whole one is let go of at once. */
export async function scaledPicture(blob, px, opts, on = globalThis) {
  const full = await on.createImageBitmap(blob, opts); if (!px || Math.max(full.width, full.height) <= px) return full;
  const k = px / Math.max(full.width, full.height), w = Math.round(full.width * k), h = Math.round(full.height * k); let small = null;
  try { small = await on.createImageBitmap(full, { resizeWidth: w, resizeHeight: h, resizeQuality: 'high', ...opts }); } catch { /* an old Safari: it keeps its size */ }
  if (!small || small.width !== w) { small?.close(); return full; } full.close(); from.set(small, () => scaledPicture(blob, px, opts, on)); return small;
}

/** The textures whose pictures are looked after. uploaded(t): does the GPU have it. */
/** packer: 3D_engine pack_textures.js's, when pictures are packed: a lost one is unpacked, decoded and packed again. */
export function createKeeper({ uploaded, packer = null, C = PICTURES }) {
  const held = new Map(); let due = 0, lost = false;
  const letGo = (t) => { const im = t.image, again = from.get(im); held.set(t, again); t.addEventListener('dispose', function gone() { held.delete(t); t.removeEventListener('dispose', gone); }); t.image = { width: im.width, height: im.height }; im.close(); };
  const each = (root, f) => { const seen = new Set(), look = (t) => { if (t?.isTexture && !seen.has(t)) { seen.add(t); f(t); } else if (Array.isArray(t)) t.forEach(look); }; root.traverse((o) => { if (o.material) for (const m of Array.isArray(o.material) ? o.material : [o.material]) { if (seen.has(m)) continue; seen.add(m); for (const k in m) if (m[k]?.isTexture) look(m[k]); if (m.uniforms) for (const u of Object.values(m.uniforms)) look(u?.value); for (const u of Object.values(m.userData?.uniforms ?? {})) look(u?.value); } }); };
  return {
    held, get lost() { return lost; },
    /** Now and then: let go of what the GPU has. root: the scene. -> how many. */
    sweep(root, dt = Infinity) {
      if (lost || (due -= dt) > 0) return 0; due = C.everyS; const ready = new Map(); // by picture: copies of a texture share one, and all of them must be up
      const seen = new Set(), see = (t) => { if (!seen.has(t) && from.has(t.image)) { seen.add(t); const l = ready.get(t.image) ?? ready.set(t.image, []).get(t.image); l.push(t); } }; each(root, see); for (const t of packer?.all ?? []) see(t); // packed ones a hand-written shader keeps to itself too
      let n = 0; for (const [im, l] of ready) { if (n >= C.perSweep) break; if (!l.every(uploaded)) continue; const again = from.get(im); for (const [i, t] of l.entries()) { if (i === 0) letGo(t); else { held.set(t, again); t.addEventListener('dispose', function gone() { held.delete(t); t.removeEventListener('dispose', gone); }); } } n++; } return n;
    },
    /** The graphics are gone: nothing may try to send a picture that is no longer here. */
    onLost() { lost = true; for (const t of [...packer?.all ?? []]) if (!held.has(t)) { packer.unpack(t); t.needsUpdate = true; } /* its picture is still here */ for (const t of held.keys()) t.version = 0; },
    /** They are back: decode every picture again and send it. -> how many could not be. */
    async onRestored() {
      const by = new Map(); for (const [t, again] of held) { const l = by.get(t.source) ?? by.set(t.source, { again, l: [] }).get(t.source); l.l.push(t); } let bad = 0;
      const todo = [...by.values()].reverse(), one = async () => { while (todo.length) { const { again, l } = todo.pop(); try { const im = await again(), live = l.filter((t) => held.has(t)); if (!live.length) { im.close(); continue; } const packed = !!packer && live.some((t) => t.userData.packed); for (const t of live) packer?.unpack(t); live[0].image = im; for (const t of live) { held.delete(t); if (packed) await packer.pack(t); if (!t.userData.packed) t.needsUpdate = true; } } catch { bad++; } } };
      await Promise.all(Array.from({ length: C.atOnce }, one)); // the first held (the town, the hero) come first
      lost = false; due = 0; return bad;
    },
  };
}

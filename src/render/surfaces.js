// Textures for the town (J, 2026-12-21: it all rendered as flat colour): the street kit's Poly Haven surfaces, the 512 px phone
// copies (colour + normal map only), bundled into the page and put on the engine's ground slots (buildTown's `uvMetres` gives
// them world-metre UVs) and on each building's wall and roof materials (the engine's building UVs are already in metres).
// Textures decode after the first frame and swap in (nothing waits on them); a failed decode keeps the flat colour.
// Pure config here; the jpg bytes come from surface_bytes.js (bundle only), so this file also runs in node tests.

export const SURFACES = {
  // ground slot -> { tex: street kit surface, metres: one tile per this many metres, tint: the colour it multiplies by }
  ground: {
    road_dirt: { tex: 'dirt', metres: 3, tint: '#f0dcc0' },
    ground_dirt: { tex: 'dirt', metres: 3, tint: '#f0dcc0' },
    open: { tex: 'dirt', metres: 3, tint: '#f0dcc0' },
    yard: { tex: 'dirt', metres: 3, tint: '#d9c09c' },
    lot: { tex: 'dirt', metres: 3, tint: '#e0c9a4' },
    park: { tex: 'dirt', metres: 3, tint: '#a6d96a' }, // the kit has no grass: dirt grain under a green tint
    walk_plank: { tex: 'worn_planks', metres: 2, tint: '#ffffff' },
    plaza: { tex: 'concrete_floor_02', metres: 2.5, tint: '#ffffff' },
    market: { tex: 'brick_pavement_02', metres: 2, tint: '#f4e8d6' },
  },
  // building material slot -> surface and tint (a roof takes the spec's colour as its tint)
  buildings: {
    brick: { tex: 'red_brick_03', tint: '#ffffff' },
    stone: { tex: 'brick_wall_001', tint: '#f2ead8' },
    stucco: { tex: 'painted_plaster_wall', tint: '#f0d6b4' },
    clapboard: { tex: 'distressed_painted_planks', tint: '#f0e0b8' },
    roof: { tex: 'rusty_metal_02', tint: null },
  },
  roofLighten: 0.55, // a roof's spec colour is mixed this far toward white before it tints the rusty metal (the texture is dark)
  normalScale: 0.7, roughness: 0.92, anisotropy: 4,
};

/** The engine's `uvMetres` option for the ground slots above. Pure. */
export const groundUvMetres = (S = SURFACES) => Object.fromEntries(Object.entries(S.ground).map(([slot, g]) => [slot, g.metres]));

/** Every surface name the config uses (what surface_bytes.js must supply). Pure. */
export const surfaceNames = (S = SURFACES) => [...new Set([...Object.values(S.ground), ...Object.values(S.buildings)].map((g) => g.tex))];

/**
 * The binder. bytes: { <surface>: { diff: Uint8Array, nor: Uint8Array } }. bind(material, surface, { tint }) tints the material now
 * and gives it the colour and normal maps once they have decoded. `ready` resolves when every requested surface has loaded.
 */
export function createSurfaces(THREE, bytes, S = SURFACES, decode = defaultDecode) {
  const loading = new Map(), waiting = new Map(); // surface -> Promise<{ diff, nor }>; surface -> [materials]
  const load = (name) => {
    if (!loading.has(name)) {
      const b = bytes[name];
      loading.set(name, b ? Promise.all([decode(b.diff), decode(b.nor)]).then(([d, n]) => {
        const mk = (img, srgb) => { const t = new THREE.Texture(img); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.flipY = false; t.anisotropy = S.anisotropy; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t; };
        return { diff: mk(d, true), nor: mk(n, false) };
      }).catch((e) => { console.warn(`surface ${name} failed, keeping flat colour`, e); return null; }) : Promise.resolve(null));
    }
    return loading.get(name);
  };
  const pending = [];
  return {
    bind(material, name, { tint = null } = {}) {
      if (tint) material.color.set(tint);
      if (S.roughness != null) material.roughness = S.roughness;
      const p = load(name).then((t) => { if (!t) return; material.map = t.diff; material.normalMap = t.nor; material.normalScale?.set(S.normalScale, S.normalScale); material.needsUpdate = true; });
      pending.push(p);
    },
    get ready() { return Promise.all(pending); },
    names: () => [...loading.keys()],
  };
}

async function defaultDecode(bytes) { return createImageBitmap(new Blob([bytes], { type: 'image/jpeg' })); }

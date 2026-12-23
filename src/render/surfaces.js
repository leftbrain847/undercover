// Textures for the town (J, 2026-12-21: it all rendered as flat colour): the street kit's Poly Haven surfaces, the 512 px phone
// copies (colour + normal map only), bundled into the page and put on the engine's ground slots (buildTown's `uvMetres` gives
// them world-metre UVs) and on each building's wall and roof materials (the engine's building UVs are already in metres).
// Textures decode after the first frame and swap in (nothing waits on them); a failed decode keeps the flat colour.
// Pure config here; the jpg bytes come from surface_bytes.js (bundle only), so this file also runs in node tests.

import { bytesOf } from './assets.js';
import { weathered } from '../../vendor/3d_engine/weather.js';

export const SURFACES = {
  // ground slot -> { tex: street kit surface, metres: one tile per this many metres, tint: the colour it multiplies by }
  ground: {
    road_dirt: { tex: 'dirt', metres: 3, tint: '#f3dfc2', gain: 1.75 },
    ground_dirt: { tex: 'dirt', metres: 3, tint: '#f3dfc2', gain: 1.9 },
    open: { tex: 'dirt', metres: 3, tint: '#f3dfc2', gain: 1.9 },
    yard: { tex: 'dirt', metres: 3, tint: '#e6cda8', gain: 1.7 },
    lot: { tex: 'dirt', metres: 3, tint: '#ead2ac', gain: 1.7 },
    park: { tex: 'dirt', metres: 3, tint: '#a9d86e', gain: 2.0 }, // the kit has no grass: dirt grain under a green tint
    walk_plank: { tex: 'worn_planks', metres: 2, tint: '#fff1dc', gain: 1.45 },
    plaza: { tex: 'concrete_floor_02', metres: 2.5, tint: '#ffffff' },
    market: { tex: 'brick_pavement_02', metres: 2, tint: '#f4e8d6', gain: 1.2 },
    wall_perimeter: { tex: 'painted_plaster_wall', metres: 3.2, tint: '#e6bf8a', gain: 1.15 },
    wall_retaining: { tex: 'brick_wall_001', metres: 2, tint: '#e9dfc8', gain: 1.1 },
  },
  // building material slot -> surface and tint (a roof takes the spec's colour as its tint)
  buildings: {
    brick: { tex: 'red_brick_03', tint: '#ffe6d6', gain: 1.35 },
    stone: { tex: 'brick_wall_001', tint: '#f2ead8', gain: 1.2 },
    stucco: { tex: 'painted_plaster_wall', tint: '#f6d9b2', gain: 1.2 },
    clapboard: { tex: 'distressed_painted_planks', tint: '#f6e6c0', gain: 1.25 },
    roof: { tex: 'rusty_metal_02', tint: null },
  },
  roofLighten: 0.55, // a roof's spec colour is mixed this far toward white before it tints the rusty metal (the texture is dark)
  normalScale: 0.7, roughness: 0.92, anisotropy: 4,
};

/**
 * The town as it is now (2026-12-23): some slots take a surface of 3D_engine's drawn grounds instead (kits/street_1924/ground), on the same UVs, and everything outdoors
 * is weathered (weather.js). slot -> { tex, tint, gain, weather }. The page hands this to createSurfaces; without it a slot is what SURFACES says.
 */
export const STREETS = {
  slots: {
    road_dirt: { tex: 'earth', tint: '#f0dcc0', gain: 1.0 }, ground_dirt: { tex: 'earth', tint: '#f7e6cc', gain: 1.06 }, open: { tex: 'earth', tint: '#f7e6cc', gain: 1.06 }, yard: { tex: 'earth', tint: '#ead3b2', gain: 0.98 }, lot: { tex: 'earth', tint: '#f0dcba', gain: 1.0 },
    park: { tex: 'grass', tint: '#ffe3b4', gain: 1.3 }, walk_plank: { tex: 'stone_slabs', tint: '#fff2de', gain: 1.25 }, plaza: { tex: 'cobbles', tint: '#fff4e2', gain: 1.35 }, market: { tex: 'cobbles', tint: '#ffeed6', gain: 1.3 },
    wall_perimeter: { tex: 'stucco_old', tint: '#e2bf8c', gain: 1.0 }, wall_retaining: { tex: 'brick_wall_001', tint: '#e9dfc8', gain: 1.1 }, stucco: { tex: 'stucco_old', tint: null, gain: 1.0 }, clapboard: { tex: 'stucco_old', tint: null, gain: 1.0 }, gate: { tex: 'stucco_old', tint: null, gain: 1.0 },
  },
  weather: { ground: { broad: 0.6, grime: 0 }, wall: { broad: 0.4, grime: 0.42, low: 1.3 }, roof: { broad: 0.5, grime: 0 } }, // by kind of slot
  // the plastered houses are painted, each its own colour (by building, in order)
  washes: ['#f0c67a', '#e79a7c', '#a9c9c6', '#f3dfb6', '#d9826a', '#b7cba0', '#8fb3c9', '#f0b98e', '#ecd9c0', '#e8b45a'],
  walls: new Set(['wall_perimeter', 'wall_retaining', 'stucco', 'gate', 'brick', 'stone', 'clapboard']),
};

/** The engine's `uvMetres` option for the ground slots above. Pure. */
export const groundUvMetres = (S = SURFACES) => Object.fromEntries(Object.entries(S.ground).map(([slot, g]) => [slot, g.metres]));

/** Every surface name the config uses (what surface_bytes.js must supply). Pure. */
export const surfaceNames = (S = SURFACES) => [...new Set([...Object.values(S.ground), ...Object.values(S.buildings)].map((g) => g.tex))];

/**
 * The binder. bytes: { <surface>: { diff: Uint8Array, nor: Uint8Array } }. bind(material, surface, { tint }) tints the material now
 * and gives it the colour and normal maps once they have decoded. `ready` resolves when every requested surface has loaded.
 */
export function createSurfaces(THREE, bytes, S = SURFACES, decode = defaultDecode, now = null) {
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
    bind(material, name, { tint = null, gain = 1, slot = null, wash = null } = {}) {
      const N = slot && now?.slots[slot]; if (N && bytes[N.tex]) { name = N.tex; tint = N.tint ?? tint; gain = N.gain ?? gain; if (wash) tint = wash; }
      if (slot && now) weathered(material, now.weather[slot === 'roof' ? 'roof' : now.walls.has(slot) ? 'wall' : 'ground']);
      if (tint) material.color.set(tint).multiplyScalar(gain); // gain: the scanned textures are dark; a colour above 1 lifts them
      if (S.roughness != null) material.roughness = S.roughness;
      const p = load(name).then((t) => { if (!t) return; material.map = t.diff; material.normalMap = t.nor; material.normalScale?.set(S.normalScale, S.normalScale); material.needsUpdate = true; });
      pending.push(p); return p;
    },
    get ready() { return Promise.all(pending); },
    names: () => [...loading.keys()],
  };
}

async function defaultDecode(asset) { return createImageBitmap(new Blob([await bytesOf(asset)], { type: 'image/jpeg' })); }

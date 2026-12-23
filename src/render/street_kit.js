// The street kit in the town (3D_engine kits/street_1924): street props (lamps, benches, bins, crates, drums, stoves), parked horse
// carts with their horses, and the 1924 truck and tourer at the gate. The props and the horse come from bundled bytes
// (street_bytes.js, phone copies) through the engine's own glTF reader (no loader, so no network code); the carts and cars are
// the kit's procedural meshes. Props are town objects (data/town.json, kinds st_*), so the walk grid blocks what you see.
// Textures and the horse decode after the first frame and swap in; a failed one keeps the flat colour (nothing waits on them).
import { STREET_PROPS, pickStreetProp } from '../../vendor/3d_engine/kits/street_1924/props.js';
import { makeCar, makeTruck, makeCart, CARS } from '../../vendor/3d_engine/kits/street_1924/vehicles3d.js';
import { prepareHorse, makeHorse, HORSE } from '../../vendor/3d_engine/kits/street_1924/horse.js';
import { parseGltf } from '../../vendor/3d_engine/gltf.js';
import { bytesOf as assetBytes } from './assets.js';
import { STREET_KINDS, STREET_CART } from '../town/objects.js';

export const STREET_KIT = {
  coats: ['bay', 'chestnut', 'dun', 'grey', 'black'], // a cart's horse, by cart number
  blanket: [0x7a3b2e, 0x3d5a4a, 0x8a6a30], // its blanket
  cartShift: -0.3, // the cart + horse is longer behind the object's middle than ahead of it: shift the group back this far (m)
  normalScale: 0.8, roughness: 0.85, anisotropy: 4,
  truck: { color: 0x4a5a3a }, car: { color: 0x2c3a2a }, // olive paint for the gate's truck and tourer
};

const T_OF = (THREE, extra = {}) => ({ THREE, ...extra }); // the kit's T: { THREE, mergeGeometries, SkeletonUtils, mergeVertices }
const text = (b) => new TextDecoder().decode(b);
const basename = (u) => u.split('/').pop();

/** The glTF's material table from its JSON: [{ name, color, doubleSided, diff, nor }] (the images' uris). Pure. */
export function materialTable(json) {
  const img = (t) => (t?.index != null ? json.images?.[json.textures?.[t.index]?.source]?.uri ?? null : null);
  return (json.materials ?? []).map((m) => ({
    name: m.name ?? '', color: m.pbrMetallicRoughness?.baseColorFactor ?? [1, 1, 1, 1], doubleSided: !!m.doubleSided,
    diff: img(m.pbrMetallicRoughness?.baseColorTexture), nor: img(m.normalTexture),
  }));
}

/** Which material index each mesh of the parsed scene wears: Map(three object -> index), by the node's name (the kit's names are unique). Pure. */
export function meshMaterials(json, scene) {
  const out = new Map(), byName = new Map();
  (json.nodes ?? []).forEach((n) => { if (n.mesh != null && n.name) byName.set(n.name, n); });
  scene.traverse((o) => {
    const def = byName.get(o.userData?.name); if (!def) return;
    const prims = json.meshes[def.mesh].primitives;
    if (o.isMesh) out.set(o, prims[0].material ?? 0); else o.children.forEach((c, k) => { if (c.isMesh) out.set(c, prims[k]?.material ?? 0); });
  });
  return out;
}

async function defaultDecode(asset) { return createImageBitmap(new Blob([await assetBytes(asset)], { type: 'image/jpeg' })); }

/**
 * The kit's loader. bytes: STREET_BYTES. -> { prop(name): Promise<Group> (a fresh clone), horse(): Promise<model> }.
 * decode(bytes) -> an image (tests pass a stub).
 */
export function createStreetLoader(THREE, bytes, o = {}) {
  const C = o.config ?? STREET_KIT, decode = o.decode ?? defaultDecode, T = o.T ?? T_OF(THREE), cache = new Map();
  const once = (k, f) => { if (!cache.has(k)) cache.set(k, f()); return cache.get(k); };
  const parse = async (file) => {
    const b = bytes[file]; if (!b) throw new Error(`street kit: no bytes for ${file}`);
    const [gltf, bin] = await Promise.all([assetBytes(b.gltf), assetBytes(b.bin)]), json = JSON.parse(text(gltf));
    const g = await parseGltf(json, { bin });
    return { json, g, b };
  };
  const texture = (b, uri, srgb) => once(uri, async () => {
    const bytesOf = b.images[uri]; if (!bytesOf) return null;
    const t = new THREE.Texture(await decode(bytesOf)); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.flipY = false; t.anisotropy = C.anisotropy;
    if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t;
  });
  async function dress({ json, g, b }) {
    const table = materialTable(json), made = new Map();
    const mat = async (i) => {
      if (made.has(i)) return made.get(i);
      const d = table[i], m = new THREE.MeshStandardMaterial({ name: d.name, color: new THREE.Color().fromArray(d.color), roughness: C.roughness, metalness: 0, side: d.doubleSided ? THREE.DoubleSide : THREE.FrontSide });
      const [map, nor] = await Promise.all([d.diff ? texture(b, d.diff, true) : null, d.nor ? texture(b, d.nor, false) : null]);
      if (map) { m.map = map; m.color.set(0xffffff); }
      if (nor) { m.normalMap = nor; m.normalScale.set(C.normalScale, C.normalScale); }
      made.set(i, m); return m;
    };
    for (const [mesh, i] of meshMaterials(json, g.scene)) mesh.material = await mat(i);
    return g;
  }
  return {
    prop: (name) => once(`prop:${name}`, async () => dress(await parse(STREET_PROPS.props[name].file))).then((g) => pickStreetProp(THREE, name, g.scene)),
    // the horse keeps the glTF's own named materials (horse.js recolours them by name); it has no textures
    horse: () => once('horse', async () => {
      const { json, g } = await parse('horse'), table = materialTable(json);
      for (const [mesh, i] of meshMaterials(json, g.scene)) mesh.material = new THREE.MeshStandardMaterial({ name: table[i].name, color: new THREE.Color().fromArray(table[i].color) });
      return prepareHorse(T, g, HORSE);
    }),
  };
}

/** The 1924 truck and tourer at the gate, in a group: [{ kind, group }] placed at the given spots. Procedural: no assets. */
export function buildVehicles(THREE, T, spots, C = STREET_KIT) {
  return spots.map((s) => {
    const group = s.kind === 'truck' ? makeTruck(T, {}, C.truck.color) : makeCar(T, {}, C.car.color);
    group.position.set(s.x, s.y ?? 0, s.z); group.rotation.y = s.ry ?? 0; group.name = `street_${s.kind}`;
    return { kind: s.kind, group };
  });
}

/**
 * Draw the town's street objects. objects: town.objects with y (onGround). T: the kit's T. -> { group, ready, update(dt) }.
 * Props appear when their bytes have decoded; a cart is drawn at once, its horse joins when the horse has loaded.
 */
export function createStreetKit(THREE, T, bytes, objects, o = {}) {
  const C = o.config ?? STREET_KIT, loader = o.loader ?? createStreetLoader(THREE, bytes, { T, config: C, decode: o.decode }), group = new THREE.Group(); group.name = 'street_kit';
  const horses = [], pending = [];
  let cart = 0;
  for (const ob of objects) {
    const place = (g, shift = 0) => { g.position.set(ob.x + Math.sin(ob.heading) * shift, ob.y ?? 0, ob.z + Math.cos(ob.heading) * shift); g.rotation.y = ob.heading; group.add(g); return g; };
    if (ob.kind === 'st_cart') {
      const n = cart++, c = place(makeCart(T, {}), C.cartShift); c.name = `street_cart_${n + 1}`;
      pending.push(loader.horse().then((model) => {
        const h = makeHorse(T, model, { color: C.coats[n % C.coats.length], tack: 'harness', blanket: C.blanket[n % C.blanket.length] });
        h.root.position.z = CARS.cart.horseAt; c.add(h.root); horses.push(h);
      }).catch((e) => console.warn('street horse failed, the cart stands without it', e)));
    } else if (STREET_KINDS[ob.kind]) {
      pending.push(loader.prop(STREET_KINDS[ob.kind]).then((g) => { place(g); g.name = ob.id; }).catch((e) => console.warn(`street prop ${ob.kind} failed`, e)));
    }
  }
  return { group, get ready() { return Promise.all(pending); }, update(dt) { for (const h of horses) h.update(dt, 0); }, horses };
}

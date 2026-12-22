// Props in the game, all from 3D_engine's 1924 props (kits/1924/props.js): pick-up items with a bobbing marker, the
// occupied-town pieces and the body stashes in the open (placed from src/town/objects.js, the list the walk grid also
// reads), barbed wire on the wall tops, and the gate's torches. Static props are merged by material, so thirty props
// are a handful of draw calls.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { buildProp, disposeProp } from '../../vendor/3d_engine/kits/1924/props.js';
import { flame } from '../../vendor/3d_engine/flame.js';
import { motesEmitter } from '../../vendor/3d_engine/motes.js';

export const PROPS = {
  marker: { color: '#f2d04a', height: 1.3, spin: 2.2, bob: 0.08 },
  items: { poison: 'poison_vial', melee: 'frying_pan', distraction: 'firecracker', key: 'cell_key', pistol: 'pistol', gun: 'rifle' }, // sim item kind -> engine prop
  itemScale: 1.5, // lying on the ground a thumb must find them
  fx: { // fire and smoke (flame.js, motes.js): the gate's torches on its towers, the general's cigar on the balcony
    torches: [{ at: [26.3, 3.3, -3] }, { at: [33.7, 3.3, -3] }], // on the gate towers' inner faces
    cigar: { ember: [0.35, 1.2, 0.2], smoke: [0.35, 1.3, 0.2] }, // from the balcony spot
  },
};

/** A small pick-up item model by sim kind (poison, melee, distraction, key, gun, pistol). */
export function itemModel(kind, C = PROPS) {
  const g = new THREE.Group(), p = buildProp(THREE, C.items[kind] ?? C.items.gun);
  p.scale.setScalar(C.itemScale); g.add(p); g.userData.prop = p;
  return g;
}

/** An item lying in the world with its marker. */
export function itemPickup(kind, C = PROPS.marker) {
  const g = new THREE.Group(), it = itemModel(kind); it.position.y = 0.85; g.add(it);
  const mk = new THREE.Mesh(new THREE.OctahedronGeometry(0.14), new THREE.MeshBasicMaterial({ color: C.color }));
  mk.position.y = C.height + 0.4; g.add(mk); g.userData.marker = mk; g.userData.item = it;
  return g;
}
export function animatePickup(g, t, C = PROPS.marker) {
  const mk = g.userData.marker; if (!mk) return;
  mk.rotation.y = t * C.spin; mk.position.y = C.height + 0.4 + Math.sin(t * 3) * C.bob;
}

/** Merge placed props ([{ kind, x, z, heading, scale?, y? }]) into one Group: one mesh per material. */
export function mergedProps(list) {
  const buckets = new Map(), tmp = new THREE.Matrix4(), built = [];
  for (const o of list) {
    if (o.own) continue; // drawn by its own module (the fountain: town_fx.js)
    const p = buildProp(THREE, o.prop ?? o.kind); p.position.set(o.x, o.y ?? 0, o.z); p.rotation.y = o.heading ?? 0; p.scale.setScalar(o.scale ?? 1); p.updateMatrixWorld(true);
    for (const m of p.children) {
      const g = m.geometry.clone().applyMatrix4(tmp.copy(m.matrixWorld));
      const b = buckets.get(m.material) ?? buckets.set(m.material, { material: m.material, geos: [] }).get(m.material);
      b.geos.push(g.index ? g.toNonIndexed() : g);
    }
    built.push(p); // kept until every prop is merged, so same-coloured ones share one material
  }
  const group = new THREE.Group(); group.name = 'props';
  for (const { material, geos } of buckets.values()) { const mesh = new THREE.Mesh(mergeGeometries(geos), material); mesh.castShadow = mesh.receiveShadow = false; group.add(mesh); for (const g of geos) g.dispose(); }
  for (const p of built) disposeProp(p); // the merged meshes keep their own copies of the geometry and the materials
  return group;
}

/** Torches at the gate and the general's cigar: { group, update(now) }. balcony: the balcony spot { x, z, y } or null. */
export function buildFx(balcony, C = PROPS.fx) {
  const group = new THREE.Group(); group.name = 'fx';
  for (const [i, t] of C.torches.entries()) { const f = flame('torch', { seed: i + 1 }); f.position.set(...t.at); group.add(f); }
  if (balcony) {
    const e = flame('ember', { seed: 7 }); e.position.set(balcony.x + C.cigar.ember[0], balcony.y + C.cigar.ember[1], balcony.z + C.cigar.ember[2]); group.add(e);
    const s = motesEmitter('smoke', { seed: 3 }); s.position.set(balcony.x + C.cigar.smoke[0], balcony.y + C.cigar.smoke[1], balcony.z + C.cigar.smoke[2]); group.add(s); group.userData.cigar = [e, s];
  }
  return group;
}

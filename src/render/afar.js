// What is not worth drawing from here: small heaped things across the square, and, indoors, the town outside. A room is drawn at its finest,
// so what little of the street its windows and doors show is walls, ground and whoever is close by.
import * as THREE from 'three';

export const AFAR = {
  /** m from the camera's person, outdoors and from inside a building, within which each kind is drawn. slack: so nothing on the line flickers. */
  goods: { out: 38, in: 9 }, carts: { out: 90, in: 12 }, trim: { out: Infinity, in: 30 }, people: { in: 15 }, slack: 3,
};

/** list: [{ o: Object3D, kind, x, z, r }] (middle and reach on the ground). update(me, indoors) shows and hides them. */
export function createAfar(list, C = AFAR) {
  return { list, update(me, indoors) { for (const q of list) { const d = Math.max(0, Math.hypot(q.x - me.x, q.z - me.z) - (q.r ?? 0)), lim = C[q.kind][indoors ? 'in' : 'out']; q.o.visible = d < lim + (q.o.visible ? C.slack : 0); } } };
}

/** Indoors, people too far away to matter are marked hidden (their bodies are kept): not whoever is in a room (`at`, `room`), nor you. Pure. */
export function hideFarFolk(people, me, indoors, C = AFAR) { return indoors ? people.map((p) => (p.id === 'player' || p.at || p.room || p.hidden || Math.hypot(p.x - me.x, p.z - me.z) < C.people.in ? p : { ...p, hidden: true })) : people; }

/** The town's things this looks after: the stalls' goods, and the street carts with their horses. */
export function farThings(town, kit) {
  const out = [], box = new THREE.Box3(), c = new THREE.Vector3(), s = new THREE.Vector3(); const add = (o, kind) => { box.setFromObject(o).getCenter(c); box.getSize(s); out.push({ o, kind, x: c.x, z: c.z, r: Math.hypot(s.x, s.z) / 2 }); };
  town.updateMatrixWorld(true); const goods = town.getObjectByName('market_goods'); if (goods) add(goods, 'goods'); town.traverse((o) => { if (o.name === 'facade_solid') add(o, 'trim'); }); for (const o of kit.children) if (/^street_cart/.test(o.name)) add(o, 'carts'); return out;
}

// Draws what town/outdoor.js lists: the carriage going round the streets with its coachman and passenger, the parked farm carts, the saddled horses, the
// yards, and the finer pieces that take the place of plain ones. All of it streams in as you near it and goes again behind you (streaming.js); none of it
// is in the start-up download. If something fails to load, the plain piece it stands for stays.
import * as THREE from 'three';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { primeJobs } from '../../vendor/3d_engine/prime.js';
import { gltfMeshoptBytes } from '../../vendor/3d_engine/asset_urls.js';
import { loadFineHorse, makeFineHorse } from '../../vendor/3d_engine/kits/street_1924/fine_horse.js';
import { makeFineCarriage } from '../../vendor/3d_engine/kits/street_1924/fine_carriage.js';
import { detailOf } from './assets.js';
import { createDrive, OUTDOOR, setsOf, yardList } from '../town/outdoor.js';

export const OUTDOOR_DRAW = { near: { cart: 78, drive: 72, horse: 44, swap: 48 }, env: 0.28, shadowFrom: 0.7, firstSeen: 34, together: 26 }; // m; env: how much the sky shines in them; shadowFrom: m high; firstSeen: m at which the carriage may first appear in front of you; together: m within which plain pieces of a kind change as one
const T = { THREE, SkeletonUtils };

/** The horse's model, shared: held while anyone near has one. files: HORSE_BYTES. */
export function createHorses(files, { bufferOf, pictureOf }) {
  let n = 0, model = null; const get = (u) => { const a = files[u.split('/').pop()]; if (!a) throw new Error(`no horse file ${u}`); return a; };
  return {
    has: () => !!files['horse.glb'], get model() { return model?.value; },
    async take() { n++; model ??= { ready: loadFineHorse(T, { phone: true, gltf: async (u) => gltfMeshoptBytes(await bufferOf(get(u))), texture: async (u) => new THREE.Texture(await pictureOf(get(u), detailOf(u))) }) }; const m = model; try { m.value = await m.ready; } catch (e) { n--; if (model === m) model = null; throw e; } return m.value; },
    give() { if (--n > 0) return; const m = model; n = 0; model = null; m?.ready.then((v) => v.dispose(), () => {}); },
  };
}

/** Plain pieces that change together: [{ kind, list: [object] }], near ones as one. Pure. */
export function swapGroups(objects, C = OUTDOOR, within = OUTDOOR_DRAW.together) {
  const out = []; for (const o of objects) if (C.swap[o.kind]) { const g = out.find((q) => q.kind === o.kind && Math.hypot(q.list[0].x - o.x, q.list[0].z - o.z) < within); if (g) g.list.push(o); else out.push({ kind: o.kind, list: [o] }); } return out;
}

/**
 * o: { S: the streamer, baked, horses, renderer, scene, camera, objects: town objects with y, surfaceY, env, plain(object) -> what is drawn for it now, has(person), crowd() }.
 * -> { frame(dt, { me, eye, people, seen }) -> { riders, body } }: riders: people to draw, body: what you can't walk through.
 */
export function createOutdoor({ S, baked, horses, renderer, scene, camera, objects, surfaceY, env, plain, has, crowd, C = OUTDOOR, D = OUTDOOR_DRAW }) {
  const props = baked.props, root = new THREE.Group(); root.name = 'outdoor'; scene.add(root);
  const lit = (g) => { const e = env(), box = new THREE.Vector3(); g.traverse((m) => { if (!m.isMesh) return; const mats = Array.isArray(m.material) ? m.material : [m.material]; for (const q of mats) if (q.isMeshStandardMaterial && q.envMap !== e) { q.envMap = e; q.envMapIntensity = D.env; q.needsUpdate = true; } if (m.castShadow && !m.isSkinnedMesh) { m.geometry.computeBoundingBox(); m.castShadow = m.geometry.boundingBox.getSize(box).length() * m.matrix.getMaxScaleOnAxis() > D.shadowFrom; } }); return g; };
  const put = (g, x, z, ry, y = surfaceY(x, z)) => { g.position.set(x, y, z); g.rotation.y = ry; return g; };
  /** One streamed group: sets of files, and how it is built from them. instead: what is drawn there till then. */
  const add = (id, mid, near, sets, build, { horse = false, instead = [], at = null, live = null } = {}) => {
    let from = null, made = null; const homes = instead.map((o) => o.parent), show = (g, on) => { g.visible = on; instead.forEach((o, i) => (on ? o.removeFromParent() : homes[i].add(o))); };
    const letGo = () => { baked.letGo(sets); if (horse) horses.give(); };
    S.add({ id: `outdoor:${id}`, x: mid.x, z: mid.z, near, at, levels: [{
      load: async () => { await baked.hold(sets); if (horse) try { await horses.take(); } catch (e) { baked.letGo(sets); throw e; } },
      jobs: () => [() => { from = new THREE.Group(); from.name = id; from.visible = false; made = build(from); lit(from); root.add(from); return from; }, ...primeJobs(renderer, () => from, scene, camera), () => from],
      show: (g) => { if (live) live(g, made); else show(g, true); }, hide: (g) => { if (live) live(null, null); g.visible = false; if (!live) show(g, false); },
      free: (g) => { made?.dispose?.(); g.removeFromParent(); made = null; letGo(); }, drop: letGo,
    }] });
  };
  const ok = (sets) => sets.every((s) => baked.hasSet(s)), byId = new Map(objects.map((o) => [o.id, o])), middle = (l) => ({ x: l.reduce((a, q) => a + q.x, 0) / l.length, z: l.reduce((a, q) => a + q.z, 0) / l.length }), beasts = new Set();
  const keep = (b) => { beasts.add(b); const d = b.dispose.bind(b); b.dispose = () => { beasts.delete(b); d(); }; return b; };

  for (const yard of Object.keys(C.yards)) { // the yards
    const list = yardList(C).filter((q) => q.yard === yard), sets = setsOf(list.map((q) => q.item)); if (!ok(sets)) continue;
    const here = list.map((q) => ({ ...q, ...byId.get(q.id), item: q.item })); add(yard, middle(here), C.near, sets, (g) => { for (const q of here) g.add(put(props.make(q.item), q.x, q.z, q.heading, q.y)); });
  }
  for (const [i, { kind, list }] of swapGroups(objects, C).entries()) { // finer pieces for plain ones
    const s = C.swap[kind], sets = setsOf([s.item]), instead = [...new Set(list.map(plain))].filter(Boolean); if (!ok(sets) || !instead.length) continue;
    add(`swap_${kind}_${i}`, middle(list), D.near.swap, sets, (g) => { for (const o of list) { const q = put(props.make(s.item, { gone: false }), o.x, o.z, o.heading, o.y); if (s.scale) q.scale.set(...s.scale); g.add(q); } }, { instead });
  }
  if (horses.has() && ok(['carriage'])) {
    objects.filter((o) => o.kind === 'st_cart').forEach((o, i) => { const old = plain(o), H = o.heading, k = C.carts.shift; add(`cart_${i}`, o, D.near.cart, ['carriage'], (g) => { const c = keep(makeFineCarriage(T, props, horses.model, { kind: C.carts.kind, coat: C.carts.coats[i % C.carts.coats.length], phase: (i * 0.37) % 1, gone: false })); g.add(put(c.root, o.x + Math.sin(H) * k, o.z + Math.cos(H) * k, H, o.y)); c.step = (dt, eye) => c.update(dt, { distance: eye.distanceTo(c.root.position) }); return c; }, { horse: true, instead: old ? [old] : [] }); });
    C.tethered.forEach((h, i) => add(`horse_${i}`, h, D.near.horse, [], (g) => { const b = keep(makeFineHorse(T, horses.model, { coat: h.coat, tack: h.tack, phase: (i * 0.43 + 0.2) % 1 })); g.add(put(b.root, h.x, h.z, h.heading)); b.step = (dt, eye) => b.update(dt, 0, eye.distanceTo(b.root.position)); return b; }, { horse: true }));
  }

  // the carriage on its round
  const drive = createDrive(C), last = { x: 0, z: 0, heading: 0, steer: 0, speed: 0, body: [] }; Object.assign(last, drive.step(0)); let car = null, seen = false; const hand = { l: new THREE.Vector3(), r: new THREE.Vector3() };
  if (horses.has() && ok(['carriage'])) add('drive', last, D.near.drive, ['carriage'], (g) => { const c = makeFineCarriage(T, props, horses.model, { kind: C.drive.kind, coat: C.drive.coat, phase: 0.6, gone: false }); g.add(c.root); return c; }, { horse: true, at: () => last, live: (g, c) => { car = c; seen = false; if (g) g.visible = false; } });
  const away = (p, v) => { if (v.unseen) return true; const dx = p.x - v.x, dz = p.z - v.z; return Math.hypot(dx, dz) > D.firstSeen || dx * v.dirX + dz * v.dirZ < -2; };
  const ready = () => C.riders.every((r) => has(r.person) && crowd()?.canAct?.(r.act));
  return {
    root, drive, get driving() { return seen; },
    /** The riders as walkers, so their bodies are asked for as the carriage nears (streaming.js walkers); they are never drawn from here. */
    waiting: () => C.riders.map((r) => ({ id: `waiting_${r.id}`, person: r.person, act: r.act, x: last.x, z: last.z })),
    frame(dt, { eye, people, view }) {
      for (const b of beasts) if (b.root.parent?.visible) b.step(dt, eye);
      Object.assign(last, drive.step(dt, seen ? people : [])); if (!car) return { riders: [], body: [] };
      if (!seen) { if (!ready() || !away(last, view)) return { riders: [], body: [] }; seen = true; car.root.parent.visible = true; }
      const y = surfaceY(last.x, last.z); put(car.root, last.x, last.z, last.heading, y); car.root.updateMatrixWorld(true);
      const riders = C.riders.map((r) => { const s = car.seats[r.seat], a = s.at, sn = Math.sin(last.heading), c = Math.cos(last.heading); return { id: r.id, person: r.person, outfit: 'civilian', act: r.act, x: last.x + a[0] * c + a[2] * sn, z: last.z - a[0] * sn + a[2] * c, y: y + a[1] - C.sit, heading: last.heading + ((s.face ?? 0) * Math.PI) / 180, anim: 'idle', alive: true, conscious: true, suspicion: 0 }; });
      const held = crowd()?.hands?.(C.riders[0].id, hand) ? hand : null; car.update(dt, { speed: last.speed, steer: last.steer, distance: eye.distanceTo(car.root.position), hands: held });
      return { riders, body: last.body.map((b, i) => ({ ...b, id: `carriage_${i}`, y: 0 })) };
    },
  };
}

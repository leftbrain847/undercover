// The real cast: 3D_engine's MakeHuman bodies (figures.js, with its detail levels) dressed in the 1924 kit's uniforms
// and restaurant staff cuts (uniform_map.js), driven by the football kit's motion library. Everyone near the camera is
// drawn this way; further out, and for outfits the engine doesn't have yet, the stand-ins (people3d.js) stay. Every
// asset is built into the page (scripts/build.mjs `?bytes`), so nothing is requested.
import * as THREE from 'three';
import { readFigureAssets, makeFigure, teamCache } from '../../vendor/3d_engine/figures.js';
import { tailoredOutfit } from '../../vendor/3d_engine/tailored.js';
import { underwearOutfit } from '../../vendor/3d_engine/underwear.js';
import { createMotion, readMotionLibrary } from '../../vendor/3d_engine/motion.js';
import { footballMotionTable } from '../../vendor/3d_engine/kits/football/motions.js';
import { uniforms } from '../../vendor/3d_engine/kits/1924/uniforms.js';
import { staff } from '../../vendor/3d_engine/kits/1924/staff.js';
import motionsMeta from '../../vendor/3d_engine/kits/football/assets/players/motions.json';
import body from '../../vendor/3d_engine/kits/football/assets/players/body.gltf?bytes';
import bodyBin from '../../vendor/3d_engine/kits/football/assets/players/body.bin?bytes';
import morphs from '../../vendor/3d_engine/kits/football/assets/players/body.morphs.json?bytes';
import morphsBin from '../../vendor/3d_engine/kits/football/assets/players/body.morphs.bin?bytes';
import motions from '../../vendor/3d_engine/kits/football/assets/players/motions.gltf?bytes';
import motionsBin from '../../vendor/3d_engine/kits/football/assets/players/motions.bin?bytes';
import medium from '../../vendor/3d_engine/kits/football/assets/players/skin_medium.webp?bytes';
import normal from '../../vendor/3d_engine/kits/football/assets/players/skin_normal.webp?bytes';
import { casualOutfit } from '../../vendor/3d_engine/casual_outfit.js';
import { TOWNSFOLK } from './townsfolk.js';
import { startleFace } from './startle.js';
import { engineOutfitOf, motionFor, scriptedActions, skinFor } from './uniform_map.js';
import { CROWD, STAND_IN, screenShare, pickCrowdLevels, runSlice } from '../../vendor/3d_engine/crowd.js';
import { CROWD_SKIN } from '../../vendor/3d_engine/crowd_skin.js';
import { withMoves, hitReaction } from '../../vendor/3d_engine/moves.js';
import { withGunMoves, gunAction } from '../../vendor/3d_engine/gun_moves.js';
import { withStandMoves } from '../../vendor/3d_engine/stand_moves.js';
import { readDressedPeople, makeDressedPerson, wearHair } from '../../vendor/3d_engine/dressed_person.js';
import { wearSling } from '../../vendor/3d_engine/arm_sling.js';
import { createHeldGun } from '../../vendor/3d_engine/held_gun.js';
import { firearms } from '../../vendor/3d_engine/kits/1924/firearms.js';
import { people1924 } from '../../vendor/3d_engine/kits/street_1924/people/index.js';
import { PEOPLE_BYTES, DRESSED_CAST, HAIR_STYLES } from './people_bytes.js';

const hashOf = (id) => { let h = 2166136261; for (const c of String(id)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };

export const FIG3D = {
  underwearKey: 'underwear', // the sim's outfit key for a stripped body (drawn in the engine's underwear)
  device: 'phone',
  // 3D_engine's crowd knobs with Undercover's detail thresholds (share of the screen's height): headless profile, kitchen,
  // 3 bodies: level 1 27 fps, level 2 40 fps, and level 2 reads fine under about a third of the screen
  crowd: { ...CROWD, near: 0.55, mid: 0.3 },
  forceLevel: null, // debug (#lod=k): every real body at one detail level
  downAction: 'td_fall_forward', settleSeconds: 3,
  sling: { prisoner: { side: 'left' } }, slingFree: ['climb'], // who has an arm in a sling (3D_engine arm_sling.js), whatever he is dressed in; what he needs both arms for
  // hair for the heads no hat covers, by outfit; which style and shade comes from the person's id
  hair: { outfits: ['hero', 'prisoner', 'server', 'bus_boy', 'line_cook', 'underwear', 'private', 'sergeant', 'colonel', 'general'], bare: 'crop', underCap: { style: 'crop', below: 0.118 }, capped: ['private', 'sergeant', 'colonel', 'general'], fixed: { cook_1: 'bun', waiter_2: 'bob' }, shades: ['#2a1d14', '#1b1512', '#3a2618', '#4a3020'] },
};

const FILES = {
  'players/body.gltf': body, 'players/body.bin': bodyBin, 'players/body.morphs.json': morphs, 'players/body.morphs.bin': morphsBin,
  'players/motions.gltf': motions, 'players/motions.bin': motionsBin,
};
const bytesOf = (u8) => u8.buffer.slice(u8.byteOffset, u8.byteOffset + u8.byteLength);
async function read(path) {
  const k = path.replace(/^\.\//, '');
  if (!FILES[k]) throw new Error(`figures3d: no inlined file ${path}`);
  return bytesOf(FILES[k]);
}

/** Decode the bodies and motions (a second or two on a phone): call behind the loading screen. */
export async function loadFigures() {
  const assets = await readFigureAssets({ body: 'players/body.gltf', read, skins: { [CROWD_SKIN.base]: medium }, normal });
  // the football library plus the engine's takedown set, shared locomotion (walk, jog, run, sprint by speed) and street moves (crouch-walk), baked on this body's skeleton
  const lib = withStandMoves(withGunMoves(withMoves(await readMotionLibrary('players/motions.gltf', footballMotionTable(motionsMeta), { read }), assets.skeleton), assets.skeleton), assets.skeleton); // adds the locomotion and takedown sets too
  let dressed = null; // the townsfolk's period clothes, and hair; without them the casual looks stay
  try { dressed = await readDressedPeople(people1924, DRESSED_CAST, { hair: HAIR_STYLES, read: async (path) => { const b = PEOPLE_BYTES[path.split('/').pop()]; if (!b) throw new Error(`no bytes for ${path}`); return bytesOf(b); } }); } catch (e) { console.warn('period townsfolk failed, casual looks stay', e); }
  return { assets, lib, dressed, outfits: new Map(), teams: new Map() };
}

function outfitFor(kit, key) {
  if (!kit.outfits.has(key)) {
    if (TOWNSFOLK.looks[key]) { kit.outfits.set(key, casualOutfit(TOWNSFOLK.looks[key])); kit.teams.set(key, teamCache()); return kit.outfits.get(key); } // townsfolk: the engine's casual clothes
    const o = engineOutfitOf(key, { uniforms, staff });
    kit.outfits.set(key, key === FIG3D.underwearKey ? underwearOutfit() : o ? tailoredOutfit(o.cut, { colors: o.colors, rank: o.rank }) : null); // stripped: the engine's underwear
    kit.teams.set(key, teamCache());
  }
  return kit.outfits.get(key);
}

/**
 * Real bodies for everyone in an outfit the engine has, with 3D_engine's crowd rules (crowd.js): detail by how big each
 * is drawn (`screenShare`, `pickCrowdLevels` under one triangle budget; level 3 = the stand-in), levels built lazily
 * within `CROWD.buildMs` a frame (one build always runs), and `preload` to build the cast under the loading screen.
 * A body is kept while its owner is out of sight (indoors, say) and rebuilt only when the outfit changes.
 * sync(people, standIns, eye, dt, hash, fov): standIns is people3d's crowd.figs (its smoothed positions are reused);
 * returns the ids drawn real, whose stand-ins the caller hides.
 */
export function createRealCrowd(scene, kit, C = FIG3D, cfg = C.crowd) {
  const live = new Map(); // id -> { holder, fig, motion, outfit, action, level }
  const stats = { real: 0, built: 0, waiting: 0 };
  const now = () => performance.now(); let clock = 0;
  function drop(id) { const r = live.get(id); if (!r) return; r.gun?.remove(); r.sling?.remove(); scene.remove(r.holder); r.motion.dispose?.(); r.fig.dispose?.(); live.delete(id); }
  // everyone draws a shade from the engine's one shared tan range (crowd_skin.js), varied by his id and nothing else: no tone belongs to a side, rank or role
  function make(p, seed, level) {
    if (p.person && kit.dressed) { // comes dressed: one mesh, no detail levels
      const holder = new THREE.Group(), fig = makeDressedPerson(kit.dressed, p.person); fig.setLevel = () => true; fig.hasLevel = () => true; holder.add(fig.root); holder.visible = false; scene.add(holder); stats.built++;
      return { holder, fig, motion: createMotion(fig, kit.lib, { facing: false, plant: false }), outfit: p.outfit, action: null, level };
    }
    const outfit = outfitFor(kit, p.outfit); if (!outfit) return null;
    const holder = new THREE.Group();
    const fig = makeFigure(kit.assets, { spec: { kind: 'character', values: {} }, ...skinFor(p.id), outfit, team: kit.teams.get(p.outfit), device: C.device,
      lazyLevels: true, level, onGround: (g) => { fig.root.position.y = g; } });
    fig.root.position.y = fig.ground;
    holder.add(fig.root); holder.visible = false; scene.add(holder);
    stats.built++;
    const r = { holder, fig, motion: createMotion(fig, kit.lib, { facing: false }), outfit: p.outfit, action: null, level };
    comb(r, p); if (C.sling[p.id]) r.sling = wearSling(fig, C.sling[p.id]); return r;
  }
  /** Hair for an uncovered head; a cap gets the short crop under it. */
  function comb(r, p) {
    const H = C.hair; if (!kit.dressed || !H.outfits.includes(p.outfit)) { if (r.hair) r.hair.visible = false; return; }
    const capped = H.capped.includes(p.outfit), n = hashOf(p.id), style = capped ? H.underCap.style : H.fixed[p.id] ?? H.bare, key = `${style}|${capped}`;
    if (r.hairStyle !== key) { r.hair?.remove(); r.hair = wearHair(r.fig, kit.dressed, style, { color: H.shades[(n >> 3) % H.shades.length], below: capped ? H.underCap.below : null }); r.hairStyle = key; }
    r.hair.visible = true;
  }
  /** The gun he has, in his hands or stowed. p.gun: { kind, state: 'stow' | 'ready' | 'aim' | 'fire', pitch? } or null. */
  function arm(r, p) {
    const k = p.gun?.kind ?? null; if (r.gunKind !== k) { r.gun?.remove(); r.gun = k ? createHeldGun(firearms.build(THREE, k)) : null; r.gunKind = k; }
    if (!r.gun) return; r.gun.object.visible = true;
    if (p.gun.state === 'stow') r.gun.stow(r.fig); else r.gun.hold(r.fig, { aim: p.gun.state !== 'ready', pitch: p.gun.pitch ?? 0 });
  }
  const wanted = (p) => !p.hidden && (!!(p.person && kit.dressed) || !!outfitFor(kit, p.outfit));
  const asks = [], levels = [];
  return {
    stats, live,
    /** Where a person's muzzle is (world), or null. */
    muzzle(id, v) { const r = live.get(id); return r?.gun && !r.gun.stowed && r.holder.visible ? r.gun.muzzle(v) : null; },
    head(id, v) { const r = live.get(id); if (!r?.holder.visible) return null; const b = (r.headBone ??= r.fig.skeleton.bones.find((q) => q.name === 'Head')); return v.setFromMatrixPosition(b.matrixWorld); },
    /** Build everyone's body at cfg.preloadLevel, in ticks: call step() a frame under the loading screen. */
    preload(people, hash) {
      const jobs = people.filter(wanted).map((p) => () => { if (!live.has(p.id)) { const r = make(p, hash(p.id), cfg.preloadLevel); if (r) live.set(p.id, r); } });
      const total = jobs.length;
      return { step() { if (jobs.length) runSlice(jobs, now, cfg.preloadMs[C.device]); return total ? 1 - jobs.length / total : 1; }, get done() { return !jobs.length; } };
    },
    clear() { for (const id of [...live.keys()]) drop(id); },
    sync(people, standIns, eye, dt, hash, fov = 55) {
      clock += dt;
      for (const [id, r] of live) {
        const p = people.find((q) => q.id === id);
        if (p && p.outfit !== r.outfit) { // take_outfit: the same body changes clothes (3D_engine fig.setOutfit), else rebuilt
          const next = outfitFor(kit, p.outfit);
          if (next && r.fig.setOutfit) { r.fig.setOutfit(next, { team: kit.teams.get(p.outfit) }); r.outfit = p.outfit; r.level = r.fig.level ?? r.level; comb(r, p); } else drop(id);
        }
        r.holder.visible = false; if (r.gun && !r.gun.stowed) r.gun.object.visible = false;
      }
      const cands = people.filter((p) => wanted(p) && standIns.get(p.id));
      asks.length = cands.length;
      cands.forEach((p, i) => { const f = standIns.get(p.id), r = live.get(p.id); asks[i] = { share: screenShare(cfg.heightM, Math.hypot(f.x - eye.x, f.z - eye.z, (eye.y ?? 0) - 1), fov), prev: r?.level ?? null, tris: null }; });
      if (C.forceLevel != null) cands.forEach((_, i) => { levels[i] = C.forceLevel; }); else pickCrowdLevels(asks, cfg, C.device, levels);
      const drawnAt = new Map(people.filter((p) => standIns.get(p.id)).map((p) => { const f = standIns.get(p.id); return [p.id, { ...p, x: f.x, z: f.z, heading: f.h }]; }));
      const scripted = drawnAt.has('player') ? scriptedActions(drawnAt.get('player'), drawnAt) : new Map();
      const order = cands.map((_, i) => i).sort((a, b) => asks[b].share - asks[a].share), t0 = now(), budget = cfg.buildMs[C.device];
      let builds = 0; const drawn = new Set(); stats.waiting = 0;
      for (const i of order) {
        const p = cands[i], k = levels[i], f = standIns.get(p.id);
        if (k === STAND_IN) continue;
        let r = live.get(p.id);
        const canBuild = () => builds === 0 || now() - t0 < budget;
        if (!r) { if (!canBuild()) { stats.waiting++; continue; } r = make(p, hash(p.id), k); builds++; if (!r) continue; live.set(p.id, r); }
        if (r.fig.setLevel(k, { build: false }) === false) {
          if (canBuild()) { r.fig.setLevel(k); builds++; } else { stats.waiting++; if (r.level == null || !r.fig.hasLevel?.(r.level)) continue; r.fig.setLevel(r.level, { build: false }); }
        }
        r.level = r.fig.level ?? k;
        const sc = scripted.get(p.id), at = sc?.place ?? { x: f.x, z: f.z, heading: f.h };
        r.holder.visible = true; r.holder.position.set(at.x, p.y ?? 0, at.z); r.holder.rotation.y = at.heading;
        if (sc?.fall) r.fell = sc.fall;
        if (p.shot && !p.standing && r.fell == null) r.fell = hitReaction(p.shot, { x: at.x, z: at.z, heading: at.heading }, { hard: true }); // falls away from the shot
        if (p.standing) r.fell = null;
        const m = motionFor(p, scripted, r.fell);
        if (p.gun?.state === 'fire' && p.gun.shotAt !== r.shotAt) { r.shotAt = p.gun.shotAt; const h = p.gun.kind === 'pistol' ? 'hand' : 'long'; r.motion.setAction(gunAction(h, 'fire', m.params?.speed ?? 0), { ...(m.params ?? {}), restart: true }); r.action = 'shot'; r.shotEnd = clock + 0.4; }
        if (r.shotEnd > clock) { /* the kick plays out */ } else if (m.action !== r.action || m.params?.speed !== r.speed) {
          const fresh = r.action === null; r.motion.setAction(m.action, m.params ?? {}); r.action = m.action; r.speed = m.params?.speed;
          if (fresh && (m.action === C.downAction || m.action === r.fell)) r.motion.update(C.settleSeconds); // a body seen first on the ground stays down, no second fall
        }
        r.motion.update(dt);
        if (p.noHead != null) { const b = (r.headBone ??= r.fig.skeleton.bones.find((q) => q.name === 'Head')); b.scale.setScalar(p.noHead ? 0.001 : 1); r.headless = p.noHead; }
        r.holder.updateMatrixWorld(true); r.sling?.hold(p.standing !== false && p.alive && !C.slingFree.includes(p.anim)); arm(r, p);
        const face = startleFace(p.suspicion), key = `${r.level}|${face ? JSON.stringify(face) : ''}`; // the level is in the key so a body that comes near gets its face
        if (r.faceKey !== key && r.fig.setExpression) { r.fig.setExpression(face ?? {}); r.faceKey = key; } // near level only; others keep the key unset
        drawn.add(p.id);
      }
      stats.real = drawn.size;
      return drawn;
    },
  };
}

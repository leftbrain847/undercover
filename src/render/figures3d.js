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
import { withMoves } from '../../vendor/3d_engine/moves.js';

export const FIG3D = {
  underwearKey: 'underwear', // the sim's outfit key for a stripped body (drawn in the engine's underwear)
  device: 'phone',
  // 3D_engine's crowd knobs with Undercover's detail thresholds (share of the screen's height): headless profile, kitchen,
  // 3 bodies: level 1 27 fps, level 2 40 fps, and level 2 reads fine under about a third of the screen
  crowd: { ...CROWD, near: 0.55, mid: 0.3 },
  forceLevel: null, // debug (#lod=k): every real body at one detail level
  downAction: 'td_fall_forward', settleSeconds: 3,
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
  const lib = withMoves(await readMotionLibrary('players/motions.gltf', footballMotionTable(motionsMeta), { read }), assets.skeleton); // adds the locomotion and takedown sets too
  return { assets, lib, outfits: new Map(), teams: new Map() };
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
  const now = () => performance.now();
  function drop(id) { const r = live.get(id); if (!r) return; scene.remove(r.holder); r.motion.dispose?.(); r.fig.dispose?.(); live.delete(id); }
  // everyone draws a shade from the engine's one shared tan range (crowd_skin.js), varied by his id and nothing else: no tone belongs to a side, rank or role
  function make(p, seed, level) {
    const outfit = outfitFor(kit, p.outfit); if (!outfit) return null;
    const holder = new THREE.Group();
    const fig = makeFigure(kit.assets, { spec: { kind: 'character', values: {} }, ...skinFor(p.id), outfit, team: kit.teams.get(p.outfit), device: C.device,
      lazyLevels: true, level, onGround: (g) => { fig.root.position.y = g; } });
    fig.root.position.y = fig.ground;
    holder.add(fig.root); holder.visible = false; scene.add(holder);
    stats.built++;
    return { holder, fig, motion: createMotion(fig, kit.lib, { facing: false }), outfit: p.outfit, action: null, level };
  }
  const wanted = (p) => !p.hidden && !!outfitFor(kit, p.outfit);
  const asks = [], levels = [];
  return {
    stats, live,
    /** Build everyone's body at cfg.preloadLevel, in ticks: call step() a frame under the loading screen. */
    preload(people, hash) {
      const jobs = people.filter(wanted).map((p) => () => { if (!live.has(p.id)) { const r = make(p, hash(p.id), cfg.preloadLevel); if (r) live.set(p.id, r); } });
      const total = jobs.length;
      return { step() { if (jobs.length) runSlice(jobs, now, cfg.preloadMs[C.device]); return total ? 1 - jobs.length / total : 1; }, get done() { return !jobs.length; } };
    },
    clear() { for (const id of [...live.keys()]) drop(id); },
    sync(people, standIns, eye, dt, hash, fov = 55) {
      for (const [id, r] of live) {
        const p = people.find((q) => q.id === id);
        if (p && p.outfit !== r.outfit) { // take_outfit: the same body changes clothes (3D_engine fig.setOutfit), else rebuilt
          const next = outfitFor(kit, p.outfit);
          if (next && r.fig.setOutfit) { r.fig.setOutfit(next, { team: kit.teams.get(p.outfit) }); r.outfit = p.outfit; r.level = r.fig.level ?? r.level; } else drop(id);
        }
        r.holder.visible = false;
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
        const m = motionFor(p, scripted, r.fell);
        if (m.action !== r.action || m.params?.speed !== r.speed) {
          const fresh = r.action === null; r.motion.setAction(m.action, m.params ?? {}); r.action = m.action; r.speed = m.params?.speed;
          if (fresh && (m.action === C.downAction || m.action === r.fell)) r.motion.update(C.settleSeconds); // a body seen first on the ground stays down, no second fall
        }
        r.motion.update(dt);
        const face = startleFace(p.suspicion), key = `${r.level}|${face ? JSON.stringify(face) : ''}`; // the level is in the key so a body that comes near gets its face
        if (r.faceKey !== key && r.fig.setExpression) { r.fig.setExpression(face ?? {}); r.faceKey = key; } // near level only; others keep the key unset
        drawn.add(p.id);
      }
      stats.real = drawn.size;
      return drawn;
    },
  };
}

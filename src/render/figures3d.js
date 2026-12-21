// The real cast: 3D_engine's MakeHuman bodies (figures.js, with its detail levels) dressed in the 1924 kit's uniforms
// and restaurant staff cuts (uniform_map.js), driven by the football kit's motion library. Everyone near the camera is
// drawn this way; further out, and for outfits the engine doesn't have yet, the stand-ins (people3d.js) stay. Every
// asset is built into the page (scripts/build.mjs `?bytes`), so nothing is requested.
import * as THREE from 'three';
import { readFigureAssets, makeFigure, teamCache } from '../../vendor/3d_engine/figures.js';
import { tailoredOutfit } from '../../vendor/3d_engine/tailored.js';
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
import light from '../../vendor/3d_engine/kits/football/assets/players/skin_light.webp?bytes';
import medium from '../../vendor/3d_engine/kits/football/assets/players/skin_medium.webp?bytes';
import dark from '../../vendor/3d_engine/kits/football/assets/players/skin_dark.webp?bytes';
import normal from '../../vendor/3d_engine/kits/football/assets/players/skin_normal.webp?bytes';
import { engineOutfitOf, motionFor } from './uniform_map.js';

export const FIG3D = {
  near: 30, // m from the camera: real bodies inside, stand-ins beyond (the far detail level)
  max: 14, // at most this many real bodies at once (the nearest)
  buildPerFrame: 1, // new bodies built per frame, so walking into a crowd doesn't stall a frame
  tones: ['light', 'medium', 'dark'],
  device: 'phone',
  downAction: 'fall_forward', settleSeconds: 3,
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
  const assets = await readFigureAssets({ body: 'players/body.gltf', read, skins: { light, medium, dark }, normal });
  const lib = await readMotionLibrary('players/motions.gltf', footballMotionTable(motionsMeta), { read });
  return { assets, lib, outfits: new Map(), teams: new Map() };
}

function outfitFor(kit, key) {
  if (!kit.outfits.has(key)) {
    const o = engineOutfitOf(key, { uniforms, staff });
    kit.outfits.set(key, o ? tailoredOutfit(o.cut, { colors: o.colors, rank: o.rank }) : null);
    kit.teams.set(key, teamCache());
  }
  return kit.outfits.get(key);
}

/**
 * Real bodies for the nearest people. sync(people, standIns, eye, dt): standIns is people3d's crowd.figs (its smoothed
 * positions are reused); returns the ids drawn real, whose stand-ins the caller hides.
 */
export function createRealCrowd(scene, kit, C = FIG3D) {
  const live = new Map(); // id -> { holder, fig, motion, outfit, action }
  const stats = { real: 0, built: 0 };
  function drop(id) { const r = live.get(id); if (!r) return; scene.remove(r.holder); r.motion.dispose?.(); r.fig.dispose?.(); live.delete(id); }
  function build(p, seed) {
    const outfit = outfitFor(kit, p.outfit); if (!outfit) return null;
    const fig = makeFigure(kit.assets, { spec: { kind: 'character', values: {} }, skin: C.tones[seed % C.tones.length], outfit, team: kit.teams.get(p.outfit), device: C.device });
    fig.root.position.y = fig.ground;
    const holder = new THREE.Group(); holder.add(fig.root); scene.add(holder);
    const motion = createMotion(fig, kit.lib, { facing: false });
    stats.built++;
    return { holder, fig, motion, outfit: p.outfit, action: null };
  }
  function sync(people, standIns, eye, dt, hash) {
    const want = people.filter((p) => !p.hidden && engineOutfitOf(p.outfit, { uniforms, staff }) && standIns.get(p.id))
      .map((p) => { const f = standIns.get(p.id); return { p, f, d: Math.hypot(f.x - eye.x, f.z - eye.z) }; })
      .filter((w) => w.d < C.near).sort((a, b) => a.d - b.d).slice(0, C.max);
    const keep = new Set(want.map((w) => w.p.id));
    for (const id of [...live.keys()]) if (!keep.has(id) || live.get(id).outfit !== want.find((w) => w.p.id === id)?.p.outfit) drop(id);
    let builds = C.buildPerFrame; const drawn = new Set();
    for (const { p, f } of want) {
      let r = live.get(p.id);
      if (!r) { if (builds-- <= 0) continue; r = build(p, hash(p.id)); if (!r) continue; live.set(p.id, r); }
      r.holder.position.set(f.x, p.y ?? 0, f.z); r.holder.rotation.y = f.h;
      const m = motionFor(p);
      if (m.action !== r.action || m.params?.speed !== r.speed) {
        const fresh = r.action === null; r.motion.setAction(m.action, m.params ?? {}); r.action = m.action; r.speed = m.params?.speed;
        if (fresh && m.action === C.downAction) r.motion.update(C.settleSeconds); // a body rebuilt on the ground stays down, no second fall
      }
      r.motion.update(dt);
      r.fig.update?.(eye);
      drawn.add(p.id);
    }
    stats.real = drawn.size;
    return drawn;
  }
  return { sync, stats, live, clear() { for (const id of [...live.keys()]) drop(id); } };
}

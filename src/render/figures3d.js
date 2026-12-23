// The real cast: 3D_engine's MakeHuman bodies (figures.js, with its detail levels) dressed in the 1924 kit's uniforms
// and restaurant staff cuts (uniform_map.js), driven by the football kit's motion library. Everyone near the camera is
// drawn this way; further out, and for outfits the engine doesn't have yet, the stand-ins (people3d.js) stay. Every
// asset is built into the page (scripts/build.mjs `?bytes`), so nothing is requested.
import * as THREE from 'three';
import { readFigureAssets, makeFigure, teamCache, FIGURES } from '../../vendor/3d_engine/figures.js';
import { createMotion, readMotionLibrary } from '../../vendor/3d_engine/motion.js';
import { footballMotionTable } from '../../vendor/3d_engine/kits/football/motions.js';
import motionsMeta from '../../vendor/3d_engine/kits/football/assets/players/motions.json';
import body from '../../vendor/3d_engine/kits/football/assets/players/body.gltf?bytes';
import bodyBin from '../../vendor/3d_engine/kits/football/assets/players/body.bin?bytes';
import morphs from '../../vendor/3d_engine/kits/football/assets/players/body.morphs.json?bytes';
import morphsBin from '../../vendor/3d_engine/kits/football/assets/players/body.morphs.bin?bytes';
import motions from '../../vendor/3d_engine/kits/football/assets/players/motions.gltf?bytes';
import motionsBin from '../../vendor/3d_engine/kits/football/assets/players/motions.bin?bytes';
import medium from '../../vendor/3d_engine/kits/football/assets/players/skin_medium.webp?bytes';
import normal from '../../vendor/3d_engine/kits/football/assets/players/skin_normal.webp?bytes';
import { bufferOf } from './assets.js';
import { outfitOf, BODY, UNDERWEAR } from './outfits3d.js';
import { createSewn, SEWN, isSewn } from './sewn.js';
import { CLOTHES_BYTES } from './clothes_bytes.js';
import { createGearWorker } from '../../vendor/3d_engine/gear_worker.js';
import { startleFace } from './startle.js';
import { ASH, ashed, ashKind } from './ash.js';
import { motionFor, styled, scriptedActions, skinFor } from './uniform_map.js';
import { CROWD, STAND_IN, screenShare, pickCrowdLevels } from '../../vendor/3d_engine/crowd.js';
import { CROWD_SKIN } from '../../vendor/3d_engine/crowd_skin.js';
import { withMoves, hitReaction } from '../../vendor/3d_engine/moves.js';
import { withGunMoves, gunAction } from '../../vendor/3d_engine/gun_moves.js';
import { withGaits } from '../../vendor/3d_engine/gaits.js';
import { withGaitStyles, personPhase } from '../../vendor/3d_engine/gait_styles.js';
import { withStandMoves } from '../../vendor/3d_engine/stand_moves.js';
import { readDressedPeople, makeDressedPerson, wearHair } from '../../vendor/3d_engine/dressed_person.js';
import { wearSling } from '../../vendor/3d_engine/arm_sling.js';
import { createHeldGun } from '../../vendor/3d_engine/held_gun.js';
import { actLoader } from '../../vendor/3d_engine/acts.js';
import { addHands } from '../../vendor/3d_engine/hands.js';
import { shapePen } from '../../vendor/3d_engine/shape_pen.js';
import { heldThing } from '../../vendor/3d_engine/kits/street_1924/held.js';
import { ACTING, actFor, actOf, GAME_ACTS } from './acting.js';
import { firearms } from '../../vendor/3d_engine/kits/1924/firearms.js';
import { people1924 } from '../../vendor/3d_engine/kits/street_1924/people/index.js';
import { workerFile } from './assets.js';
import { PICTURES, scaledPicture } from './pictures.js';
import { PEOPLE_BYTES, DRESSED_CAST, HAIR_STYLES } from './people_bytes.js';

const hashOf = (id) => { let h = 2166136261; for (const c of String(id)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };

export const FIG3D = {
  ash: ASH, // soot from the cannon (ash.js)
  underwearKey: UNDERWEAR, // the sim's outfit key for a stripped body (drawn in the engine's underwear)
  device: 'phone',
  // 3D_engine's crowd knobs with Undercover's detail thresholds (share of the screen's height): headless profile, kitchen,
  // 3 bodies: level 1 27 fps, level 2 40 fps, and level 2 reads fine under about a third of the screen
  crowd: { ...CROWD, near: 0.55, mid: 0.3, far: 0.015 /* to 115 m: the far body is 4 draws, a stand-in 11 */ },
  forceLevel: null, // debug (#lod=k): every real body at one detail level
  downAction: 'td_fall_forward', settleSeconds: 3,
  sling: { prisoner: { side: 'left' } }, slingFree: ['climb'], // who has an arm in a sling (3D_engine arm_sling.js), whatever he is dressed in; what he needs both arms for
  // hair for the heads no hat covers, by outfit; which style and shade comes from the person's id
  hair: { outfits: ['hero', 'prisoner', 'server', 'bus_boy', 'line_cook', 'underwear', 'private', 'sergeant', 'colonel', 'general'], bare: 'crop', underCap: { style: 'crop', below: 0.118 }, capped: ['private', 'sergeant', 'colonel', 'general'], fixed: { cook_1: 'bun', waiter_2: 'bob' }, shades: ['#2a1d14', '#1b1512', '#3a2618', '#4a3020'] },
};

FIGURES.eyesUpTo = 1; // eyes at the middle level too: it is what you see of someone a few metres off

const FILES = {
  'players/body.gltf': body, 'players/body.bin': bodyBin, 'players/body.morphs.json': morphs, 'players/body.morphs.bin': morphsBin,
  'players/motions.gltf': motions, 'players/motions.bin': motionsBin,
};
async function read(path) {
  const k = path.replace(/^\.\//, '');
  if (!FILES[k]) throw new Error(`figures3d: no inlined file ${path}`);
  return bufferOf(FILES[k]);
}

const FIRST_HAIR = ['crop']; // the style nearly everyone has; the others come with the townsfolk
const WORKER = typeof __GEAR_WORKER__ === 'undefined' ? null : __GEAR_WORKER__; // the split build's clothes worker (scripts/build.mjs); the one-file page has none

/**
 * Decode the bodies and motions (a second or two on a phone): call behind the loading screen. The townsfolk who come dressed
 * are not in it: ask for each with kit.person(name) when he is wanted.
 */
export async function loadFigures() {
  const body = read('players/body.gltf'), kit = { assets: null, lib: null, dressed: null, outfits: new Map(), teams: new Map(), gear: null };
  const files = Object.fromEntries(await Promise.all(['players/body.gltf', 'players/body.bin', 'players/body.morphs.json', 'players/body.morphs.bin'].map(async (k) => [k, k === 'players/body.gltf' ? await body : await read(k)])));
  let worker = null, broken = false; if (WORKER) try { worker = new Worker(new URL(workerFile(WORKER), document.baseURI), { type: 'module' }); worker.onerror = () => { broken = true; }; worker.postMessage({ files }); } catch (e) { console.warn('no clothes worker, fitting on the page', e); worker = null; } // it starts on its own copy while the page reads its
  const [assets, football] = await Promise.all([readFigureAssets({ body: 'players/body.gltf', read: async (p) => files[p.replace(/^\.\//, '')] ?? read(p), skins: { [CROWD_SKIN.base]: await skinOf(medium) }, normal: await skinOf(normal) }), readMotionLibrary('players/motions.gltf', footballMotionTable(motionsMeta), { read })]);
  if (broken) { console.warn('no clothes worker, fitting on the page'); worker.terminate(); worker = null; } // it failed before anyone was listening for its answers
  kit.assets = assets; kit.gear = createGearWorker(worker, assets, { device: FIG3D.device });
  kit.sewn = createSewn(assets, CLOTHES_BYTES, bufferOf); kit.inSewn = new Set(); // who wears sewn clothes by now (streaming.js brings them)
  // the football library plus the engine's takedown set, shared locomotion (walk, jog, run, sprint by speed) and street moves (crouch-walk), baked on this body's skeleton
  kit.lib = withGaitStyles(withGaits(withStandMoves(withGunMoves(withMoves(football, assets.skeleton), assets.skeleton), assets.skeleton), assets.skeleton), assets.skeleton); // adds the locomotion and takedown sets too; the gaits last, they take over stand, walk and run
  kit.acts = actLoader(kit.lib, assets.skeleton, GAME_ACTS); kit.lib = kit.acts.lib; // what people do with their hands (acting.js), worked out one at a time once the game is running (sync)
  // the townsfolk's period clothes, and hair; without them the casual looks stay
  const files1924 = async (path) => { const b = PEOPLE_BYTES[path.split('/').pop()]; if (!b) throw new Error(`no bytes for ${path}`); return bufferOf(b); }, asked = new Map();
  try { kit.dressed = await readDressedPeople(people1924, [], { hair: FIRST_HAIR, read: files1924 }); } catch (e) { console.warn('period clothes and hair failed, casual looks stay', e); }
  /** Someone who comes dressed ('jake'), or a hair style ({ hair: 'bob' }): resolves once kit.dressed has it. */
  kit.person = (name) => { const h = name.hair, k = h ? `hair:${h}` : name; if (!asked.has(k)) asked.set(k, readDressedPeople(people1924, h ? [] : [name], { hair: h ? [h] : [], read: files1924, decode: (b, type) => scaledPicture(new Blob([b], { type }), PICTURES.personPx, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }) }).then((d) => { for (const [n, v] of d.people) kit.dressed.people.set(n, v); for (const [n, v] of d.hair) kit.dressed.hair.set(n, v); return true; })); return asked.get(k); };
  return kit;
}
const skinOf = (asset) => bufferOf(asset);

export const TOWN_CAST = DRESSED_CAST, LATER_HAIR = HAIR_STYLES.filter((h) => !FIRST_HAIR.includes(h));

function outfitFor(kit, key) {
  if (!kit.outfits.has(key)) { kit.outfits.set(key, outfitOf(key)); kit.teams.set(key, teamCache()); }
  return kit.outfits.get(key);
}
/** What the clothes worker calls an outfit. */
const gearId = (kit, key) => (kit.inSewn?.has(key) ? SEWN.id + key : key);

/**
 * Sewn clothes for an outfit key, in steps for stream.js. What the middle level's load leaves behind is an outfit nobody wears yet; the
 * steps fit it (in the worker), put it on a body off screen and send that to the GPU; only the last one makes it what the key means, and
 * sync() then changes whoever wears it, one person a frame. prime(get): the steps that ready an object (prime.js).
 */
export function sewnJobs(kit, key, prime) {
  const outfit = kit.sewn.outfit(key, outfitOf(key)), team = teamCache(); let fig = null;
  const fit = (k) => () => kit.gear.want(outfit, SEWN.id + key, k, BODY);
  return [fit(1), fit(2), () => { fig = makeFigure(kit.assets, { spec: BODY, ...skinFor(key), outfit, team, device: FIG3D.device, lazyLevels: true, level: 1 }); }, ...prime(() => fig.root), () => { fig.dispose(); kit.outfits.set(key, outfit); kit.teams.set(key, team); kit.inSewn.add(key); return key; }];
}
/** The steps for its near level, once loaded: fitted in the worker, its maps sent up one at a time. send(texture): to the GPU. */
export function sewnNearJobs(kit, key, send) { return [() => kit.gear.want(outfitFor(kit, key), SEWN.id + key, 0, BODY), ...kit.sewn.maps(key).map((t) => () => send(t)), () => key]; }
export { isSewn };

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
    if (p.person && kit.dressed?.people.has(p.person)) { // comes dressed: one mesh, no detail levels
      const holder = new THREE.Group(), fig = makeDressedPerson(kit.dressed, p.person); fig.setLevel = () => true; fig.hasLevel = () => true; holder.add(fig.root); holder.visible = false; scene.add(holder); stats.built++;
      return { holder, fig, motion: createMotion(fig, kit.lib, { facing: false, plant: false }), dressed: true, outfit: p.outfit, action: null, level };
    }
    const outfit = outfitFor(kit, p.outfit); if (!outfit) return null;
    const holder = new THREE.Group();
    const fig = makeFigure(kit.assets, { spec: BODY, ...skinFor(p.id), outfit, team: kit.teams.get(p.outfit), device: C.device,
      lazyLevels: true, level, onGround: (g) => { fig.root.position.y = g; } });
    fig.root.position.y = fig.ground;
    holder.add(fig.root); holder.visible = false; scene.add(holder);
    stats.built++;
    const r = { holder, fig, motion: createMotion(fig, kit.lib, { facing: false }), outfit: p.outfit, clad: outfit, action: null, level };
    comb(r, p); if (C.sling[p.id]) r.sling = wearSling(fig, C.sling[p.id]); return r;
  }
  /** Hair for an uncovered head; a cap gets the short crop under it. */
  function comb(r, p) {
    const H = C.hair; r.noHair = false; if (!kit.dressed || !H.outfits.includes(p.outfit)) { if (r.hair) r.hair.visible = false; return; }
    const capped = H.capped.includes(p.outfit), n = hashOf(p.id), style = capped ? H.underCap.style : H.fixed[p.id] ?? H.bare, key = `${style}|${capped}`;
    if (!kit.dressed.hair.has(style)) { r.noHair = true; return; } // still on its way: sync() combs again
    if (r.hairStyle !== key) { r.hair?.remove(); r.hair = wearHair(r.fig, kit.dressed, style, { color: H.shades[(n >> 3) % H.shades.length], below: capped ? H.underCap.below : null }); r.hairStyle = key; }
    r.hair.visible = true;
  }
  /** The gun he has, in his hands or stowed. p.gun: { kind, state: 'stow' | 'ready' | 'aim' | 'fire', pitch? } or null. */
  function arm(r, p) {
    const k = p.gun?.kind ?? null; if (r.gunKind !== k) { r.gun?.remove(); r.gun = k ? createHeldGun(firearms.build(THREE, k)) : null; r.gunKind = k; }
    if (!r.gun) return; r.gun.object.visible = true;
    if (p.gun.state === 'stow' && p.anim === 'sit') { r.gun.object.visible = false; return; } /* seated: he has put his rifle down; on his back it went through him and the chair */ if (p.gun.state === 'stow') r.gun.stow(r.fig); else r.gun.hold(r.fig, { aim: p.gun.state !== 'ready', pitch: p.gun.pitch ?? 0 });
  }
  /** Dusted with ash (the cannon). Each body gets its own materials for it, and its own back after. blink: 0 open .. 1 shut; crooked: his cap. */
  function soot(r, on, blink = 0, crooked = false) {
    if (!on && !r.sooted) return; r.sooted ??= new Map();
    r.ash ??= { uAshBlink: { value: 0 }, uAshTilt: { value: 0 }, uAshEyes: { value: eyesOf(r) } };
    r.ash.uAshBlink.value = blink; r.ash.uAshTilt.value = crooked ? C.ash.cap.tilt : 0;
    r.fig.root.traverse((o) => {
      const kind = o.isMesh && ashKind(o); if (!kind) return; const was = r.sooted.get(o);
      if (on && o.material !== was?.black) { for (const m of [was?.black ?? []].flat()) if (![was.own].flat().includes(m)) m.dispose(); /* not yet, or its clothes have changed since */ const own = o.material, black = Array.isArray(own) ? own.map((m) => ashed(THREE, m, kind, r.ash, C.ash)) : ashed(THREE, own, kind, r.ash, C.ash); o.material = black; r.sooted.set(o, { own, black }); }
      else if (!on && was) { if (o.material === was.black) o.material = was.own; for (const m of [was.black].flat()) if (![was.own].flat().includes(m)) m.dispose(); r.sooted.delete(o); }
    });
    if (!on) r.sooted = r.ash = null;
  }
  /** The middle of his left and right eye at rest (the eyes' own mesh): [left, right]. */
  function eyesOf(r) {
    const sum = [new THREE.Vector4(0, 0, 0, 0), new THREE.Vector4(0, 0, 0, 0)];
    r.fig.root.traverse((o) => { if (o.isMesh && o.name === 'eyes') { const p = o.geometry.attributes.position; for (let i = 0; i < p.count; i++) { const s = sum[p.getX(i) > 0 ? 0 : 1]; s.x += p.getX(i); s.y += p.getY(i); s.z = Math.max(s.z, p.getZ(i)); s.w++; } } });
    return sum.map((s) => (s.w ? new THREE.Vector3(s.x / s.w, s.y / s.w, s.z) : new THREE.Vector3(0, -9, 0)));
  }
  const comesDressed = (p) => !!p.person && !!kit.dressed?.people.has(p.person), wanted = (p) => !p.hidden && (comesDressed(p) || !!outfitFor(kit, p.outfit));
  /** Are the clothes for level k made? If not, ask the worker (true without one: the page builds them, as it always did). */
  const fitted = (p, k) => { if (comesDressed(p)) return true; const o = outfitFor(kit, p.outfit), near = k === 0 && kit.inSewn?.has(p.outfit); if (near && !kit.sewn.hasNear(p.outfit)) return !!o && kit.gear?.has(o, 0, BODY); /* its near level is on its way (streaming.js) */ if (!kit.gear?.alive || !o || kit.gear.has(o, k, BODY)) return true; kit.gear.want(o, gearId(kit, p.outfit), k, BODY); return false; };
  const asks = [], levels = []; let actWait = 0, handed = 0; const heldMats = {};
  /** What his act has him hold, in fingers that close round it: near bodies only (the far ones' hands are a few pixels). */
  function grasp(r, name) {
    const a = r.level === 0 && name && !r.dressed ? actOf(name) : null, want = a?.held && (a.held.left || a.held.right) ? name : null; if (r.holding === want) return; if (want && !r.fig.hands) { if (handed) return; handed = 1; addHands(r.fig); } // one pair of hands a frame
    for (const o of r.things ?? []) o.removeFromParent(); r.things = []; r.holding = want; if (!want) return;
    for (const s of ['left', 'right']) { const n = a.held[s], at = n && r.fig.hands.hold(s, a.grips?.[s]); if (!at) continue; const key = `${n}`; const o = (things.get(key) ?? things.set(key, heldThing(THREE, shapePen(1), n, heldMats)).get(key))?.clone(); if (!o) continue; o.position.copy(at.position); o.quaternion.copy(at.quaternion); r.fig.hands.bone(s).add(o); r.things.push(o); }
  }
  const things = new Map(); for (const [k, rough, metal] of [['soft', 0.55, 0], ['metal', 0.32, 0.9]]) heldMats[k] = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: rough, metalness: metal, side: THREE.DoubleSide });
  return {
    stats, live,
    /** Where a person's muzzle is (world), or null. */
    muzzle(id, v) { const r = live.get(id); return r?.gun && !r.gun.stowed && r.holder.visible ? r.gun.muzzle(v) : null; },
    head(id, v) { const r = live.get(id); if (!r?.holder.visible) return null; const b = (r.headBone ??= r.fig.skeleton.bones.find((q) => q.name === 'Head')); return v.setFromMatrixPosition(b.matrixWorld); },
    /** Build everyone's body at cfg.preloadLevel, in ticks: call step() a frame under the loading screen. */
    preload(people, hash) {
      if (kit.gear?.alive) for (const k of new Set([cfg.preloadLevel, 2])) for (const key of new Set(people.filter((p) => wanted(p) && !comesDressed(p)).map((p) => p.outfit))) kit.gear.want(outfitFor(kit, key), key, k, BODY); // the worker starts on everyone's clothes
      const jobs = people.filter(wanted).map((p) => Object.assign(() => { if (!live.has(p.id)) { const r = make(p, hash(p.id), cfg.preloadLevel); if (r) live.set(p.id, r); } }, { p }));
      const total = jobs.length;
      return { step() { const t0 = now(); do { const i = jobs.findIndex((j) => fitted(j.p, cfg.preloadLevel)); if (i < 0) break; jobs.splice(i, 1)[0](); } while (now() - t0 < cfg.preloadMs[C.device]); return total ? 1 - jobs.length / total : 1; }, get done() { return !jobs.length; } };
    },
    clear() { for (const id of [...live.keys()]) drop(id); },
    /** Has this act been worked out yet? */
    canAct: (name) => !!kit.acts?.has(name),
    /** Where someone's hands are (world), into out { l, r }: false when he isn't drawn. */
    hands(id, out) { const r = live.get(id); if (!r?.holder.visible || r.action == null) return false; const B = (r.handBones ??= ['LeftHand', 'RightHand'].map((n) => r.fig.skeleton.bones.find((b) => b.name === n))); if (!B[0] || !B[1]) return false; B[0].getWorldPosition(out.l); B[1].getWorldPosition(out.r); return true; },
    sync(people, standIns, eye, dt, hash, fov = 55) {
      clock += dt; handed = 0; let changed = 0; if (kit.acts && --actWait <= 0) actWait = kit.acts.step(0) ? 2 : 1e9; // one act every few frames until they are all here
      for (const [id, r] of live) {
        const p = people.find((q) => q.id === id);
        if (p && p.outfit !== r.outfit && fitted(p, r.level ?? 1)) { // take_outfit: the same body changes clothes (3D_engine fig.setOutfit), else rebuilt
          const next = outfitFor(kit, p.outfit);
          if (next && r.fig.setOutfit) { r.fig.setOutfit(next, { team: kit.teams.get(p.outfit) }); r.outfit = p.outfit; r.clad = next; r.level = r.fig.level ?? r.level; comb(r, p); } else drop(id);
        } else if (p && !r.dressed && r.clad !== kit.outfits.get(p.outfit) && r.outfit === p.outfit && !changed && fitted(p, r.level ?? 1)) { changed = 1; const next = outfitFor(kit, p.outfit); r.fig.setOutfit(next, { team: kit.teams.get(p.outfit) }); r.clad = next; r.level = r.fig.level ?? r.level; } // his sewn clothes are here
        r.holder.visible = false; if (r.gun && !r.gun.stowed) r.gun.object.visible = false;
      }
      const cands = people.filter((p) => wanted(p) && standIns.get(p.id));
      asks.length = cands.length;
      cands.forEach((p, i) => { const f = standIns.get(p.id), r = live.get(p.id); asks[i] = { share: screenShare(cfg.heightM, Math.hypot(f.x - eye.x, f.z - eye.z, (eye.y ?? 0) - 1), fov), prev: r?.level ?? null, tris: null }; });
      if (C.forceLevel != null) cands.forEach((_, i) => { levels[i] = C.forceLevel; }); else pickCrowdLevels(asks, cfg, C.device, levels);
      const drawnAt = new Map(people.filter((p) => standIns.get(p.id)).map((p) => { const f = standIns.get(p.id); return [p.id, { ...p, x: f.x, z: f.z, heading: f.h }]; }));
      const scripted = drawnAt.has('player') ? scriptedActions(drawnAt.get('player'), drawnAt) : new Map();
      const boss = [drawnAt.get(ACTING.salute.to)].find((p) => p?.alive) ?? null; // nobody salutes a man who is down
      const order = cands.map((_, i) => i).sort((a, b) => asks[b].share - asks[a].share), t0 = now(), budget = cfg.buildMs[C.device];
      let builds = 0; const drawn = new Set(); stats.waiting = 0;
      for (const i of order) {
        const p = cands[i], k = levels[i], f = standIns.get(p.id);
        if (k === STAND_IN) continue;
        let r = live.get(p.id);
        if (r?.noHair) comb(r, p);
        const canBuild = () => builds === 0 || now() - t0 < budget;
        if (!r) { if (!canBuild() || !fitted(p, k)) { stats.waiting++; continue; } r = make(p, hash(p.id), k); builds++; if (!r) continue; live.set(p.id, r); }
        if (r.fig.setLevel(k, { build: false }) === false) {
          if (canBuild() && fitted(p, k)) { r.fig.setLevel(k); builds++; } else { stats.waiting++; if (r.level == null || !r.fig.hasLevel?.(r.level)) continue; r.fig.setLevel(r.level, { build: false }); }
        }
        r.level = r.fig.level ?? k;
        const sc = scripted.get(p.id), at = sc?.place ?? (p.act ? p : { x: f.x, z: f.z, heading: f.h }); // someone who rides is exactly on his seat
        r.holder.visible = true; r.holder.position.set(at.x, p.y ?? 0, at.z); r.holder.rotation.set(p.pitch ?? 0, at.heading, p.roll ?? 0, 'YXZ'); // pitch, roll: a body going over in an accident (falls.js)
        if (p.cue !== r.cue) { r.cue = p.cue; r.action = p.cue ? '' : null; } // an accident gives him something new to do
        r.motion.layers.plant = !p.air && !p.cue && !r.dressed; // feet in the air are not planted on the ground
        if (sc?.fall || p.fall) r.fell = sc?.fall ?? p.fall;
        if (p.shot && !p.standing && r.fell == null) r.fell = hitReaction(p.shot, { x: at.x, z: at.z, heading: at.heading }, { hard: true }); // falls away from the shot
        if (p.standing) r.fell = null;
        let m = styled(motionFor(p, scripted, r.fell), p, hashOf(p.id)); const act = scripted.has(p.id) || p.play || r.fell && !p.act ? null : p.act ?? actFor({ ...p, x: at.x, z: at.z }, hashOf(p.id), clock, boss); if (act && kit.acts?.has(act) && kit.acts.has('seated')) { m = { action: act }; if (p.anim === 'sit') { r.holder.position.x += Math.sin(at.heading) * ACTING.seat; r.holder.position.z += Math.cos(at.heading) * ACTING.seat; } } if (p.play) m = { action: p.play }; grasp(r, m.action === act ? act : null); if (m.params) m.params.phase = r.phase ??= p.anim === 'march' ? 0 : personPhase(p.id); // soldiers step together, everyone else in his own time
        if (p.gun?.state === 'fire' && p.gun.shotAt !== r.shotAt) { r.shotAt = p.gun.shotAt; const h = p.gun.kind === 'pistol' ? 'hand' : 'long'; r.motion.setAction(gunAction(h, 'fire', m.params?.speed ?? 0), { ...(m.params ?? {}), restart: true }); r.action = 'shot'; r.shotEnd = clock + 0.4; }
        if (r.shotEnd > clock) { /* the kick plays out */ } else if (m.action !== r.action || m.params?.speed !== r.speed) {
          const fresh = r.action === null; r.motion.setAction(m.action, m.params ?? {}); r.action = m.action; r.speed = m.params?.speed;
          if (p.settle) r.motion.update(C.settleSeconds); // already there: no cross-fade from the pose before
          if (fresh && (m.action === C.downAction || m.action === r.fell)) r.motion.update(C.settleSeconds); // a body seen first on the ground stays down, no second fall
          else if (fresh && act && p.anim === 'sit') r.motion.update(2); // seen first already on his chair
        }
        r.motion.update(dt);
        if (p.noHead != null) { const b = (r.headBone ??= r.fig.skeleton.bones.find((q) => q.name === 'Head')); b.scale.setScalar(p.noHead ? 0.001 : 1); r.headless = p.noHead; }
        soot(r, !!p.soot, p.blink ?? 0, !!p.crooked);
        r.holder.updateMatrixWorld(true); r.sling?.hold(p.standing !== false && p.alive && !C.slingFree.includes(p.anim)); arm(r, p);
        const face = startleFace(p.face ?? p.suspicion), key = `${r.level}|${face ? JSON.stringify(face) : ''}`; // the level is in the key so a body that comes near gets its face
        if (r.faceKey !== key && r.fig.setExpression) { r.fig.setExpression(face ?? {}); r.faceKey = key; } // near level only; others keep the key unset
        drawn.add(p.id);
      }
      stats.real = drawn.size;
      return drawn;
    },
  };
}

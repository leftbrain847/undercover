// Undercover: the page. Sets up three.js, runs the sim each frame and draws it: the town, the cast, the player and
// the controls. Game rules live in the sim; this file only reads its state and sends it the player's actions.
import * as THREE from 'three';
import { RENDER } from './config.js';
import { createSim } from '../sim/index.js';
import { makeTown } from '../town/world.js';
import { buildTown3D, TOWN3D } from './town3d.js';
import { createTownsfolk } from './townsfolk.js';
import { createSurfaces } from './surfaces.js';
import { SURFACE_BYTES } from './surface_bytes.js';
import { createCrowd, makePerson, pose, OUTFITS, hashId } from './people3d.js';
import { loadFigures, createRealCrowd, FIG3D } from './figures3d.js';
import { bindControls, cameraFor, padVisible, CONTROLS } from './controls.js';
import { buildingWalls, fixedWalls, seeThroughStep, SEE_THROUGH } from './see_through.js';
import { introAt, introHeading, introYaw, introCamYaw, introFade, INTRO } from './intro.js';
import { sceneOf } from './view_state.js';
import { buildRooms } from './rooms.js';
import { createHud } from './hud.js';
import { createPause, uatOn } from './pause.js';
import { createMinimap } from './minimap.js';
import { createExitMarker } from './exit_marker.js';
import { undercoverCams } from './cams.js';
import { viewAdjust, pickedView, overrideCamera, subjectProjectionShift, nextView, pickCustomView, pickStandardView, saveCustomView } from '../../vendor/3d_engine/camera_views.js';
import { injectCameraAdjustCss, loadCustomViews, saveCustomViews, mountCameraAdjust } from '../../vendor/3d_engine/camera_views_ui.js';
import { flowCount, flowWarmth, createFlowSound } from './flow.js';
import { roadAxes } from '../../vendor/3d_engine/auto_cam.js';
import { createGovernor } from './perf.js';
import { itemPickup, animatePickup, buildFx } from './props.js';
import { updateFlames } from '../../vendor/3d_engine/flame.js';
import { updateMotes } from '../../vendor/3d_engine/motes.js';
import { createGroundFollower } from './ground_y.js';
import { updateLiquids } from '../../vendor/3d_engine/liquid.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { createStreetKit } from './street_kit.js';
import { STREET_BYTES } from './street_bytes.js';
import { buildChimneys, buildFountain, buildLanterns, buildLines, buildPath, jailDust, TOWN_FX } from './town_fx.js';

const canvas = document.getElementById('game');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
const governor = createGovernor(Math.min(devicePixelRatio, RENDER.maxPixelRatio));
renderer.setPixelRatio(governor.ratio);
const scene = new THREE.Scene();
scene.background = new THREE.Color(RENDER.sky);
scene.fog = new THREE.Fog(RENDER.fog.color, RENDER.fog.near, RENDER.fog.far);
const camera = new THREE.PerspectiveCamera(RENDER.fov, 1, RENDER.near, RENDER.far);
const sun = new THREE.DirectionalLight(RENDER.sun.color, RENDER.sun.intensity);
sun.position.set(...RENDER.sun.pos);
scene.add(sun, new THREE.HemisphereLight(RENDER.hemi.sky, RENDER.hemi.ground, RENDER.hemi.intensity));

const town = makeTown();
const sim = createSim({ seed: RENDER.seed, town }); // first: the town's climb spot is built where the sim puts the entry
const surfaces = createSurfaces(THREE, SURFACE_BYTES); // the street kit's textures decode after the first frame and swap in (surfaces.js)
const town3d = buildTown3D(town, TOWN3D, { entry: sim.state.entry, surfaces });
scene.add(town3d.group);
const onGround = (list) => list.map((o) => ({ ...o, y: town.surfaceY(o.x, o.z) })); // placed things carry the ground's height
const townsfolk = createTownsfolk(town); // casual-dressed walkers on the sidewalks: ambience only, not in the sim (townsfolk.js)
const exitMarker = createExitMarker(); scene.add(exitMarker.group);
const fx = buildFx(town3d.info.balconySpot); town3d.group.add(fx); // gate torches and the general's cigar (flame.js, motes.js)
town3d.group.add(buildChimneys(town3d.info.buildings).group); // chimney smoke on a few roofs
town3d.group.add(buildLanterns(town3d.info.doors).group); // wall lanterns by the street doors
town3d.group.add(buildFountain(onGround(town.objects), renderer).group); // the plaza fountain (liquid.js water)
town3d.group.add(buildLines(onGround(town.objects), town3d.info.gate).group); // washing lines in the yards, bunting over the gate (whip_rope.js)
const streetKit = createStreetKit(THREE, { THREE, SkeletonUtils, mergeGeometries, mergeVertices }, STREET_BYTES, onGround(town.objects)); town3d.group.add(streetKit.group); // lamps, benches, bins, crates, drums, stoves and parked horse carts (street kit); they decode after the first frame
town3d.group.add(buildPath(town3d.info.doors, town.surfaceY).group); // the residence's stepping-stone garden path (stepping_stone.js)
// debug views for screenshots: #view=overview | lineup | x,z,height
const view = new URLSearchParams(location.hash.slice(1)).get('view');

// debug: start in a room or spot (#at=kitchen), skipping the intro
const at = new URLSearchParams(location.hash.slice(1)).get('at');
if (at) sim.teleport(at);
if (at || view || new URLSearchParams(location.hash.slice(1)).has('uat')) globalThis.undercoverDebug = { sim, camera, get real() { return realCrowd; }, get controls() { return controls; }, get ready() { return ready && intro.t >= INTRO.seconds; } }; // debug hooks for screenshots and checks only (scripts/uat_start_check.mjs)
const crowd = createCrowd(scene);
if (view === 'lineup') Object.keys(OUTFITS).forEach((k, i) => { const f = makePerson(k, i); f.position.set(36 + i * 1.1, 0, 80); pose(f, i % 3 === 1 ? 'smoke' : 'idle', 0.5); scene.add(f); });

// the real bodies load behind a loading screen; the stand-ins stay if they fail
const loading = Object.assign(document.createElement('div'), { id: 'loading', textContent: 'Loading the town…' });
loading.style.cssText = 'position:fixed;inset:0;display:flex;align-items:center;justify-content:center;background:#2a1d14;color:#f4ead2;font:600 18px system-ui,sans-serif;letter-spacing:.04em;z-index:10';
document.body.appendChild(loading);
let realCrowd = null, ready = false;
const noReal = new URLSearchParams(location.hash.slice(1)).has('standins'); // debug: compare without the real bodies
// then the cast is built under the same screen (3D_engine crowd preload, a slice a frame so the text can paint)
const finishLoading = () => { ready = true; loading.remove(); };
setTimeout(() => (noReal ? Promise.resolve(null) : loadFigures())
  .then((kit) => {
    if (!kit) return finishLoading();
    const lod = new URLSearchParams(location.hash.slice(1)).get('lod');
    realCrowd = createRealCrowd(scene, kit, lod ? { ...FIG3D, forceLevel: Number(lod) } : FIG3D);
    const pre = realCrowd.preload([...sim.state.people, ...townsfolk.people(0)], hashId);
    const tick = () => {
      try { const k = pre.step(); loading.textContent = `Loading the town… ${Math.round(k * 100)}%`; } catch (e) { console.warn('preload failed, keeping stand-ins', e); try { realCrowd.clear(); } catch { /* already broken */ } realCrowd = null; return finishLoading(); }
      if (pre.done) finishLoading(); else requestAnimationFrame(tick);
    };
    tick();
  })
  .catch((e) => { console.warn('real bodies failed, keeping stand-ins', e); finishLoading(); }), 30);

const interiors = buildRooms();
for (const g of Object.values(interiors.groups)) scene.add(g);
interiors.groups[TOWN_FX.jailDust.room]?.add(jailDust()); // dust in the cell block
const ground = createGroundFollower(); // people, the hero and dropped items stand on the ground's height (ground_y.js)
const pickups = new Map(); // item id -> group, for items lying in the open town
function syncItems(s, t) {
  const seen = new Set();
  for (const it of s.items ?? []) {
    if (it.room) continue;
    seen.add(it.id);
    if (!pickups.has(it.id)) { const g = itemPickup(it.kind); g.position.set(it.x, town.surfaceY(it.x, it.z), it.z); scene.add(g); pickups.set(it.id, g); }
    animatePickup(pickups.get(it.id), t);
  }
  for (const [id, g] of pickups) if (!seen.has(id)) { scene.remove(g); pickups.delete(id); }
  const pan = interiors.groups.kitchen.userData.pan; if (pan) pan.visible = (s.items ?? []).some((i) => i.id === pan.userData.itemId);
}

const hud = document.getElementById('hud');
// #stats: fps, draw calls, triangles, how many people animate this frame
const stats = new URLSearchParams(location.hash.slice(1)).has('stats') ? { el: Object.assign(document.createElement('div'), { id: 'hud-stats', style: 'position:fixed;left:8px;bottom:8px;font:11px monospace;color:#fff;background:#0008;padding:3px 6px' }), n: 0, at: 0 } : null;
if (stats) hud.appendChild(stats.el);
const hudView = createHud(hud, { onRestart: () => location.reload() });
const minimap = createMinimap(hud, town.view);
const flowSound = createFlowSound();
let paused = false, speed = 1; // speed: the pause sheet's 1x / 2x / 4x, applied to the time fed to the sim
// Camera views (3D_engine camera_views.js): the three presets, Custom 1-3 saved on this phone, and the Adjust mode
const CAMS = undercoverCams();
const store = (() => { try { return localStorage; } catch { return null; } })();
let views = loadCustomViews(store, CAMS), liveAdjust = null;
const keepViews = () => saveCustomViews(store, views, CAMS);
const camView = {
  list: () => [...CONTROLS.camOrder.map((m) => ({ id: m, label: CONTROLS.camLabels[m], on: views.pick === null && controls.mode === m })),
    ...views.slots.flatMap((v, i) => (v ? [{ id: `custom${i}`, label: CAMS.labels[i], on: views.pick === i }] : []))],
  pick(id) {
    const m = /^custom(\d)$/.exec(id);
    if (m) { views = pickCustomView(views, +m[1]); controls.setMode(views.slots[+m[1]].preset, false); } else { views = pickStandardView(views); controls.setMode(id, false); }
    keepViews();
  },
  next() { const n = nextView(controls.mode, views, CAMS); camView.pick(n.kind === 'custom' ? `custom${n.slot}` : n.preset); },
  adjust() { pauseSheet.hide(); adjustUi.open(liveAdjust = viewAdjust(pickedView(views), CAMS)); },
};
const introWall = town3d.info.breach ?? town3d.info.retaining; // gives the way into town at the entry (the opening has no climb: intro.js)
const controls = bindControls(hud, { onAct: (a) => { if (intro.t >= INTRO.seconds) sim.act(a); }, yaw: introYaw(introWall, sim.state.player), onPause: () => pauseSheet.toggle(), onCamNext: () => camView.next() });
const pauseSheet = createPause(hud, { controls, cams: camView, objectives: () => sim.state.objectives, speed: { get: () => speed, set: (n) => { speed = n; } },
  rewind: uatOn(location.search) && typeof sim.rewind === 'function' ? { now: () => sim.state.clockMin * 60, to: (t) => sim.rewind(t) } : null, onResume: () => { paused = false; } });
injectCameraAdjustCss(document);
const adjustUi = mountCameraAdjust(hud, {
  views: () => views,
  save: (i, a) => { views = saveCustomView(views, i, { preset: controls.mode, yawDeg: 0, ...a }, CAMS); views = pickCustomView(views, i); keepViews(); },
  change: (a) => { liveAdjust = a; },
  done: () => { adjustUi.close(); liveAdjust = null; pauseSheet.open(); },
}, CAMS);
const openPause = pauseSheet.open; pauseSheet.open = () => { paused = true; openPause(); };
document.addEventListener('visibilitychange', () => { if (document.hidden && ready) pauseSheet.open(); });
const W = town3d.info.wall, R = town3d.info.retaining, PH = W.height;
const camWalls = [{ a: R.a, b: R.b, height: R.height },
  { a: { x: W.x0, z: W.z0 }, b: { x: W.x1, z: W.z0 }, height: PH }, { a: { x: W.x1, z: W.z0 }, b: { x: W.x1, z: W.z1 }, height: PH },
  { a: { x: W.x1, z: W.z1 }, b: { x: W.x0, z: W.z1 }, height: PH }, { a: { x: W.x0, z: W.z1 }, b: { x: W.x0, z: W.z0 }, height: PH }];
// the free camera: buildings and room walls in the way fade (see_through.js, 3D_engine wall_cam); the perimeter and
// retaining walls can't fade, so they pull the camera in
const see = {
  town: { fade: buildingWalls(town3d.info.buildings), fixed: fixedWalls(camWalls), obj: new Map(town3d.info.buildings.map((b) => [b.key, b.group])) },
  rooms: new Map(Object.keys(interiors.groups).map((k) => [k, { fade: interiors.walls(k), fixed: [], obj: new Map(Object.entries(interiors.groups[k].userData.walls)) }])),
  st: null, at: null,
};
function setOpacity(obj, v) {
  obj.traverse((o) => {
    const m = o.material; if (!m || m.opacity === v) return;
    const t = v < 0.999; m.opacity = v; if (m.transparent !== t) { m.transparent = t; m.depthWrite = !t; m.needsUpdate = true; }
  });
}
function seeThrough(key, wantEye, head, dt, pullIn) {
  const S = key === 'town' ? see.town : see.rooms.get(key);
  if (see.at !== key) { const old = see.at === 'town' ? see.town : see.rooms.get(see.at); if (old) for (const o of old.obj.values()) setOpacity(o, 1); see.st = null; see.at = key; }
  const r = seeThroughStep(see.st, S.fade, pullIn ? S.fixed : [], wantEye, head, dt); see.st = r.st;
  for (const [id, v] of Object.entries(r.values)) { const o = S.obj.get(id); if (o) setOpacity(o, v); }
  return r.pos;
}
const fadeIn = Object.assign(document.createElement('div'), { id: 'fade-in' }); fadeIn.style.cssText = 'position:fixed;inset:0;background:#2a1d14;pointer-events:none;z-index:9;opacity:' + (view || at ? 0 : 1); document.body.appendChild(fadeIn);
let prevHero = null, camV = null; const roads = roadAxes(town.plan); // the town's streets, once
const intro = { t: view || at ? INTRO.seconds : 0, wall: introWall, yawAt: () => introCamYaw(intro.t, introWall, sim.state.player), heading: introHeading(introWall, sim.state.player) };

/** the auto camera's pull-back: the eye moves out from the look point by its distance scale */
const followed = (v) => (camV && camV.distanceScale !== 1 ? { eye: { x: v.look.x + (v.eye.x - v.look.x) * camV.distanceScale, y: v.look.y + (v.eye.y - v.look.y) * camV.distanceScale, z: v.look.z + (v.eye.z - v.look.z) * camV.distanceScale }, look: v.look } : v);

// Fill the screen either way up: size from what the canvas actually covers (CSS: the whole dynamic viewport), and
// look again on every resize, rotation and viewport change (iOS sends rotation before the new size settles).
function resize() {
  const r = canvas.getBoundingClientRect(), w = Math.round(r.width) || innerWidth, h = Math.round(r.height) || innerHeight;
  renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
}
addEventListener('resize', resize); addEventListener('orientationchange', () => { resize(); setTimeout(resize, 250); });
visualViewport?.addEventListener('resize', resize);
if (typeof ResizeObserver !== 'undefined') new ResizeObserver(resize).observe(canvas);
resize();

const eye = new THREE.Vector3(), look = new THREE.Vector3();
let last = performance.now(), first = true;
renderer.setAnimationLoop((now) => {
  const ms = now - last, dt = Math.min(0.1, ms / 1000); last = now;
  const r = governor.frame(ms); if (r) renderer.setPixelRatio(r);
  const started = ready && intro.t >= INTRO.seconds, playing = started && !paused; // started: the camera keeps the player's view while paused
  const mv = playing ? controls.frame(dt) : { dx: 0, dz: 0 };
  if (!paused) sim.act({ type: 'move', dx: mv.dx, dz: mv.dz });
  const T0 = performance.now();
  const s = paused ? sim.state : sim.tick(playing ? dt * speed : 0); // paused: the sim isn't ticked
  const T1 = performance.now();
  const moving = Math.hypot(mv.dx, mv.dz) > 0.05;
  // the player: climbs over the retaining wall at the start, then follows the sim
  if (moving) intro.moved = true;
  let me = { id: 'player', outfit: s.player.outfit, x: s.player.x, z: s.player.z, y: 0, heading: intro.moved ? s.player.heading : intro.heading, busy: s.player.busy, carrying: s.player.carrying, anim: s.player.carrying ? 'drag' : s.player.gait ?? 'idle', alive: !s.player.dead, conscious: true };
  if (intro.t < INTRO.seconds) { intro.t += ready && !paused ? dt : 0; me = { ...me, ...introAt(intro.t, intro.wall, s.player) }; }
  if (fadeIn) { if (intro.t >= INTRO.seconds) { fadeIn.style.opacity = 0; } else if (ready) fadeIn.style.opacity = introFade(intro.t); }
  // the auto camera (3D_engine v2), in the engine town's frame: the hero's velocity from his sim spot, focus from state.focus
  const off = town.off, hv = prevHero && dt > 0 ? { vx: (s.player.x - prevHero.x) / dt, vz: (s.player.z - prevHero.z) / dt } : { vx: 0, vz: 0 }; prevHero = { x: s.player.x, z: s.player.z };
  if (!started) camV = null; // paused keeps the last view
  if (playing && !s.player.room) {
    const c = controls.follow(dt, now, { x: s.player.x + off, z: s.player.z + off, ...hv, heading: moving ? Math.atan2(mv.dx, mv.dz) : s.player.heading }, roads, s.focus ? { x: s.focus.x + off, z: s.focus.z + off } : null);
    if (c) camV = { distanceScale: c.distanceScale, look: { x: c.look.x - off, z: c.look.z - off } };
  }
  const sc = sceneOf(s, town3d.info.balconySpot, interiors);
  if (sc.interior) me = { ...me, ...interiors.player(sc.interior, s.player.at, s.player.heading), anim: s.player.carrying ? 'drag' : s.player.gait ?? 'idle' }; // walks round the room on the sim's spot
  else if (sc.me) me = { ...me, ...sc.me, anim: 'idle' };
  town3d.group.visible = !sc.interior; interiors.show(sc.interior);
  scene.background.set(sc.interior ? RENDER.interiorBg : RENDER.sky); scene.fog.color.set(sc.interior ? RENDER.interiorBg : RENDER.fog.color);
  for (const g of pickups.values()) g.visible = !sc.interior;
  syncItems(s, now / 1000);
  // feet on the ground: outdoors everyone stands at the surface's height (eased at a curb); a room's floor and the balcony keep their own y
  const stand = (p) => (sc.interior || sc.me && p === me ? p : { ...p, y: (p.y ?? 0) + ground.step(p.id, town.surfaceY(p.x, p.z), dt) });
  const folk = sc.interior || sc.me ? [] : townsfolk.people(now / 1000, me).map(stand); // outdoors only
  const everyone = [...sc.people.map(stand), ...folk, stand(me)];
  crowd.sync(everyone, camera.position, dt, now / 1000);
  const T2 = performance.now();
  if (realCrowd) {
    try { for (const id of realCrowd.sync(everyone, crowd.figs, camera.position, dt, hashId, camera.fov)) crowd.figs.get(id).root.visible = false; }
    catch (e) { console.warn('real bodies failed mid-game, back to stand-ins', e); realCrowd.clear(); realCrowd = null; }
  }
  const T3 = performance.now();
  const where = new Map(everyone.map((p) => [p.id, p]));
  controls.update(s.player, playing ? sim.nearby() : [], s.people, where); // sim spots; where: drawn spots for the facing test
  exitMarker.update(s.entry, now / 1000, !sc.interior, camera.position);
  const flow = flowCount(s); if (playing) flowSound.onFlow(flow);
  controls.draw(now, padVisible(ready, paused), flowWarmth(flow)); // the pad, stick and camera button show from load; the pad does nothing until the opening ends
  hudView.update(s, now); minimap.update(s, started ? controls.yaw : intro.yawAt());

  if (view === 'overview') { camera.position.set(140, 120, 175); camera.lookAt(45, 0, 65); }
  else if (view === 'lineup') { camera.position.set(42, 1.6, 85.5); camera.lookAt(42, 1.1, 80); }
  else if (view && view.includes(',')) { const [x, z, h] = view.split(',').map(Number); camera.position.set(x, h, z + h * 1.1); camera.lookAt(x, 0, z); }
  else {
    const where0 = sc.interior ?? 'town'; if (where0 !== see.at) first = true; // a new place: no glide across the map
    const fit = sc.interior ? interiors.camera(sc.interior, camera.aspect) : null; // a room: the engine's phone framing, the whole room on screen
    if (fit && started) controls.setYaw(fit.yaw);
    const yaw = started ? controls.yaw : intro.yawAt();
    const view0 = fit ? { eye: fit.eye, look: fit.look } : followed(cameraFor(camV ? { ...me, x: camV.look.x, z: camV.look.z } : me, yaw, started ? controls.mode : 'raised')), adj = started && !fit ? (liveAdjust ?? viewAdjust(pickedView(views), CAMS)) : null;
    const want = adj ? { eye: overrideCamera(view0.eye, view0.look, adj, CAMS), look: view0.look } : view0;
    camera.updateProjectionMatrix(); if (adj) camera.projectionMatrix.elements[9] += subjectProjectionShift(adj.subjectPct, CAMS) - subjectProjectionShift(CAMS.adjust.subject.default, CAMS); // the presets frame at the default; the slider moves the player from there
    const k = first ? 1 : Math.min(1, dt * CONTROLS.camEase);
    eye.lerp(new THREE.Vector3(want.eye.x, want.eye.y, want.eye.z), k); look.lerp(new THREE.Vector3(want.look.x, want.look.y, want.look.z), k);
    const head = { x: me.x, y: (me.y ?? 0) + SEE_THROUGH.headY, z: me.z };
    const pos = seeThrough(where0, { x: eye.x, y: eye.y, z: eye.z }, head, dt, started && !me.y && !sc.interior); // first: settle at once
    camera.position.set(pos.x, pos.y, pos.z); camera.lookAt(look); first = false;
  }
  const T4 = performance.now();
  updateFlames(now / 1000, dt, renderer); updateMotes(now / 1000, renderer); updateLiquids(now / 1000); streetKit.update(dt);
  renderer.render(scene, camera);
  const T5 = performance.now();
  if (stats) { const P = stats.p ??= { sim: 0, crowd: 0, real: 0, rest: 0, draw: 0 }; P.sim += T1 - T0; P.crowd += T2 - T1; P.real += T3 - T2; P.rest += T4 - T3; P.draw += T5 - T4; }
  if (stats) { stats.n++; if (now - stats.at > 1000) { stats.el.textContent = `${Math.round(stats.n * 1000 / (now - stats.at))} fps · ${renderer.info.render.calls} draws · ${(renderer.info.render.triangles / 1000).toFixed(0)}k tris · ${crowd.stats.animated}/${crowd.stats.drawn} animated · ${realCrowd?.stats.real ?? 0} real · x${renderer.getPixelRatio()} · ms/frame ${Object.entries(stats.p ?? {}).map(([k, v]) => `${k} ${(v / stats.n).toFixed(1)}`).join(' ')}`; stats.p = null; stats.n = 0; stats.at = now; } }
});

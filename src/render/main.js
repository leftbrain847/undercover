// Undercover: the page. Sets up three.js, runs the sim each frame and draws it: the town, the cast, the player and
// the controls. Game rules live in the sim; this file only reads its state and sends it the player's actions.
import * as THREE from 'three';
import { RENDER } from './config.js';
import { createSim } from '../sim/index.js';
import { makeTown } from '../town/world.js';
import { cameraClamp } from '../town/town_plan.js';
import { buildTown3D, TOWN3D } from './town3d.js';
import { createCrowd, makePerson, pose, OUTFITS, hashId } from './people3d.js';
import { loadFigures, createRealCrowd } from './figures3d.js';
import { bindControls, cameraFor, clampToWalls, CONTROLS } from './controls.js';
import { introAt, INTRO } from './intro.js';
import { sceneOf } from './view_state.js';
import { buildInteriors } from './interiors.js';
import { createHud } from './hud.js';
import { createGovernor } from './perf.js';
import { itemPickup, animatePickup } from './props3d.js';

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
const town3d = buildTown3D(town);
scene.add(town3d.group);
// debug views for screenshots: #view=overview | lineup | x,z,height
const view = new URLSearchParams(location.hash.slice(1)).get('view');

const sim = createSim({ seed: RENDER.seed, town });
// debug: start in a room or spot (#at=kitchen), skipping the intro
const at = new URLSearchParams(location.hash.slice(1)).get('at');
if (at) sim.teleport(at);
if (at || view) globalThis.undercoverDebug = { sim, get real() { return realCrowd; } }; // debug hooks for screenshots and checks only
const crowd = createCrowd(scene);
if (view === 'lineup') Object.keys(OUTFITS).forEach((k, i) => { const f = makePerson(k, i); f.position.set(36 + i * 1.1, 0, 80); pose(f, i % 3 === 1 ? 'smoke' : 'idle', 0.5); scene.add(f); });

// the real bodies load behind a loading screen; the stand-ins stay if they fail
const loading = Object.assign(document.createElement('div'), { id: 'loading', textContent: 'Loading the town…' });
loading.style.cssText = 'position:fixed;inset:0;display:flex;align-items:center;justify-content:center;background:#2a1d14;color:#f4ead2;font:600 18px system-ui,sans-serif;letter-spacing:.04em;z-index:10';
document.body.appendChild(loading);
let realCrowd = null, ready = false;
setTimeout(() => loadFigures().then((kit) => { realCrowd = createRealCrowd(scene, kit); })
  .catch((e) => console.warn('real bodies failed, keeping stand-ins', e))
  .finally(() => { ready = true; loading.remove(); }), 30);

const interiors = buildInteriors();
for (const g of Object.values(interiors.groups)) scene.add(g);
const pickups = new Map(); // item id -> group, for items lying in the open town
function syncItems(s, t) {
  const seen = new Set();
  for (const it of s.items ?? []) {
    if (it.room) continue;
    seen.add(it.id);
    if (!pickups.has(it.id)) { const g = itemPickup(it.kind); g.position.set(it.x, 0, it.z); scene.add(g); pickups.set(it.id, g); }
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
const controls = bindControls(hud, { onAct: (a) => sim.act(a), yaw: INTRO.yaw });
const W = town3d.info.wall, R = town3d.info.retaining, PH = TOWN3D.perimeter.height;
const camWalls = [{ a: R.a, b: R.b, height: R.height },
  { a: { x: W.x0, z: W.z0 }, b: { x: W.x1, z: W.z0 }, height: PH }, { a: { x: W.x1, z: W.z0 }, b: { x: W.x1, z: W.z1 }, height: PH },
  { a: { x: W.x1, z: W.z1 }, b: { x: W.x0, z: W.z1 }, height: PH }, { a: { x: W.x0, z: W.z1 }, b: { x: W.x0, z: W.z0 }, height: PH }];
const intro = { t: view || at ? INTRO.seconds : 0, wall: town3d.info.retaining };

function resize() {
  const w = innerWidth, h = innerHeight;
  renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
}
addEventListener('resize', resize); resize();

const eye = new THREE.Vector3(), look = new THREE.Vector3();
let last = performance.now(), first = true;
renderer.setAnimationLoop((now) => {
  const ms = now - last, dt = Math.min(0.1, ms / 1000); last = now;
  const r = governor.frame(ms); if (r) renderer.setPixelRatio(r);
  const playing = ready && intro.t >= INTRO.seconds;
  const mv = playing ? controls.frame(dt) : { dx: 0, dz: 0 };
  sim.act({ type: 'move', dx: mv.dx, dz: mv.dz });
  const s = sim.tick(playing ? dt : 0);
  const moving = Math.hypot(mv.dx, mv.dz) > 0.05;
  // the player: climbs over the retaining wall at the start, then follows the sim
  if (moving) intro.moved = true;
  let me = { id: 'player', outfit: s.player.outfit, x: s.player.x, z: s.player.z, y: 0, heading: intro.moved ? s.player.heading : INTRO.yaw - Math.PI, busy: s.player.busy, anim: s.player.carrying ? 'drag' : moving ? (Math.hypot(mv.dx, mv.dz) > 0.85 ? 'run' : 'walk') : 'idle', alive: !s.player.dead, conscious: true };
  if (!playing) { intro.t += ready ? dt : 0; me = { ...me, ...introAt(intro.t, intro.wall, s.player) }; }
  const sc = sceneOf(s, town3d.info.balconySpot);
  if (sc.interior) me = { ...me, ...interiors.player(sc.interior), anim: 'idle' };
  else if (sc.me) me = { ...me, ...sc.me, anim: 'idle' };
  town3d.group.visible = !sc.interior; interiors.show(sc.interior);
  scene.background.set(sc.interior ? RENDER.interiorBg : RENDER.sky); scene.fog.color.set(sc.interior ? RENDER.interiorBg : RENDER.fog.color);
  for (const g of pickups.values()) g.visible = !sc.interior;
  syncItems(s, now / 1000);
  const everyone = [...sc.people, me];
  crowd.sync(everyone, camera.position, dt, now / 1000);
  if (realCrowd) {
    try { for (const id of realCrowd.sync(everyone, crowd.figs, camera.position, dt, hashId)) crowd.figs.get(id).root.visible = false; }
    catch (e) { console.warn('real bodies failed mid-game, back to stand-ins', e); realCrowd.clear(); realCrowd = null; }
  }
  controls.update(s.player, playing ? sim.nearby() : []);
  hudView.update(s, now);

  if (view === 'overview') { camera.position.set(140, 120, 175); camera.lookAt(45, 0, 65); }
  else if (view === 'lineup') { camera.position.set(42, 1.6, 85.5); camera.lookAt(42, 1.1, 80); }
  else if (view && view.includes(',')) { const [x, z, h] = view.split(',').map(Number); camera.position.set(x, h, z + h * 1.1); camera.lookAt(x, 0, z); }
  else if (sc.interior) { const c = interiors.camera(sc.interior, camera.aspect, camera.fov); camera.position.set(c.eye.x, c.eye.y, c.eye.z); camera.lookAt(c.look.x, c.look.y, c.look.z); first = true; }
  else {
    const yaw = playing ? controls.yaw : INTRO.yaw;
    const want = cameraFor(me, yaw, playing ? controls.mode : 'raised');
    const from = { x: me.x, y: (me.y ?? 0) + 1.6, z: me.z };
    const safe = me.y ? want.eye : clampToWalls(from, cameraClamp(town.plan, from, want.eye), playing ? camWalls : []);
    const k = first ? 1 : Math.min(1, dt * CONTROLS.camEase);
    eye.lerp(new THREE.Vector3(safe.x, safe.y, safe.z), k); look.lerp(new THREE.Vector3(want.look.x, want.look.y, want.look.z), k);
    camera.position.copy(eye); camera.lookAt(look); first = false;
  }
  renderer.render(scene, camera);
  if (stats) { stats.n++; if (now - stats.at > 1000) { stats.el.textContent = `${Math.round(stats.n * 1000 / (now - stats.at))} fps · ${renderer.info.render.calls} draws · ${(renderer.info.render.triangles / 1000).toFixed(0)}k tris · ${crowd.stats.animated}/${crowd.stats.drawn} animated · ${realCrowd?.stats.real ?? 0} real · x${renderer.getPixelRatio()}`; stats.n = 0; stats.at = now; } }
});

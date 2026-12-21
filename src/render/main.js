// Undercover: the page. Sets up three.js, runs the sim each frame and draws it: the town, the cast, the player and
// the controls. Game rules live in the sim; this file only reads its state and sends it the player's actions.
import * as THREE from 'three';
import { RENDER } from './config.js';
import { createSim } from '../sim/index.js';
import { makeTown } from '../town/world.js';
import { cameraClamp } from '../town/town_plan.js';
import { buildTown3D } from './town3d.js';
import { createCrowd, makePerson, pose, OUTFITS } from './people3d.js';
import { bindControls, cameraFor, CONTROLS } from './controls.js';
import { introAt, INTRO } from './intro.js';
import { visiblePeople } from './view_state.js';

const canvas = document.getElementById('game');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, RENDER.maxPixelRatio));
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
const crowd = createCrowd(scene);
if (view === 'lineup') Object.keys(OUTFITS).forEach((k, i) => { const f = makePerson(k, i); f.position.set(36 + i * 1.1, 0, 80); pose(f, i % 3 === 1 ? 'smoke' : 'idle', 0.5); scene.add(f); });

const hud = document.getElementById('hud');
const controls = bindControls(hud, { onAct: (a) => sim.act(a), yaw: INTRO.yaw });
const intro = { t: view ? INTRO.seconds : 0, wall: town3d.info.retaining };

function resize() {
  const w = innerWidth, h = innerHeight;
  renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
}
addEventListener('resize', resize); resize();

const eye = new THREE.Vector3(), look = new THREE.Vector3();
let last = performance.now(), first = true;
renderer.setAnimationLoop((now) => {
  const dt = Math.min(0.1, (now - last) / 1000); last = now;
  const playing = intro.t >= INTRO.seconds;
  const mv = playing ? controls.frame(dt) : { dx: 0, dz: 0 };
  sim.act({ type: 'move', dx: mv.dx, dz: mv.dz });
  const s = sim.tick(playing ? dt : 0);
  const moving = Math.hypot(mv.dx, mv.dz) > 0.05;
  // the player: climbs over the retaining wall at the start, then follows the sim
  let me = { id: 'player', outfit: s.player.outfit, x: s.player.x, z: s.player.z, y: 0, heading: s.player.heading, anim: s.player.carrying ? 'drag' : moving ? (Math.hypot(mv.dx, mv.dz) > 0.85 ? 'run' : 'walk') : 'idle', alive: !s.player.dead, conscious: true };
  if (!playing) { intro.t += dt; me = { ...me, ...introAt(intro.t, intro.wall, s.player) }; }
  crowd.sync([...visiblePeople(s), me], camera.position, dt, now / 1000);
  controls.update(s.player, playing ? sim.nearby() : []);

  if (view === 'overview') { camera.position.set(140, 120, 175); camera.lookAt(45, 0, 65); }
  else if (view === 'lineup') { camera.position.set(42, 1.6, 85.5); camera.lookAt(42, 1.1, 80); }
  else if (view && view.includes(',')) { const [x, z, h] = view.split(',').map(Number); camera.position.set(x, h, z + h * 1.1); camera.lookAt(x, 0, z); }
  else {
    const yaw = playing ? controls.yaw : INTRO.yaw;
    const want = cameraFor(me, yaw, playing ? controls.mode : 'raised');
    const safe = cameraClamp(town.plan, { x: me.x, y: (me.y ?? 0) + 1.6, z: me.z }, want.eye);
    const k = first ? 1 : Math.min(1, dt * CONTROLS.camEase);
    eye.lerp(new THREE.Vector3(safe.x, safe.y, safe.z), k); look.lerp(new THREE.Vector3(want.look.x, want.look.y, want.look.z), k);
    camera.position.copy(eye); camera.lookAt(look); first = false;
  }
  renderer.render(scene, camera);
});

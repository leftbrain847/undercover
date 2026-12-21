// Undercover: the page. Sets up three.js, runs the sim each frame and draws it.
import * as THREE from 'three';
import { RENDER } from './config.js';
import { createSim } from './sim_stub.js';
import { makeTown } from '../town/world.js';
import { buildTown3D } from './town3d.js';
import { createCrowd, makePerson, pose, OUTFITS } from './people3d.js';

const canvas = document.getElementById('game');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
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
// debug views for screenshots: #view=overview | #view=x,z,height
const view = new URLSearchParams(location.hash.slice(1)).get('view');

const sim = createSim({ seed: RENDER.seed });
const crowd = createCrowd(scene);
// debug: every outfit in a row in the Plaza (#view=lineup)
if (view === 'lineup') Object.keys(OUTFITS).forEach((k, i) => { const f = makePerson(k, i); f.position.set(36 + i * 1.1, 0, 80); pose(f, i % 3 === 1 ? 'smoke' : 'idle', 0.5); scene.add(f); });

function resize() {
  const w = innerWidth, h = innerHeight;
  renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
}
addEventListener('resize', resize); resize();

let last = performance.now();
renderer.setAnimationLoop((now) => {
  const dt = Math.min(0.1, (now - last) / 1000); last = now;
  const s = sim.tick(dt);
  crowd.sync([...s.people, { id: 'player', outfit: s.player.outfit, x: s.player.x, z: s.player.z, heading: s.player.heading, anim: s.player.moving ? 'walk' : 'idle', alive: true, conscious: true }], camera.position, dt, now / 1000);
  if (view === 'overview') { camera.position.set(140, 120, 175); camera.lookAt(45, 0, 65); }
  else if (view === 'lineup') { camera.position.set(42, 1.6, 85.5); camera.lookAt(42, 1.1, 80); }
  else if (view) { const [x, z, h] = view.split(',').map(Number); camera.position.set(x, h, z + h * 1.1); camera.lookAt(x, 0, z); }
  else { camera.position.set(s.player.x, 6, s.player.z + 9); camera.lookAt(s.player.x, 1.2, s.player.z); }
  renderer.render(scene, camera);
});

// Undercover: the page. Sets up three.js, runs the sim each frame and draws it.
import * as THREE from 'three';
import { RENDER } from './config.js';
import { createSim } from './sim_stub.js';
import { makeTown } from '../town/world.js';
import { buildTown3D } from './town3d.js';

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
const marker = new THREE.Mesh(new THREE.CapsuleGeometry(0.3, 1.1), new THREE.MeshLambertMaterial({ color: 0x223355 }));
scene.add(marker);

function resize() {
  const w = innerWidth, h = innerHeight;
  renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
}
addEventListener('resize', resize); resize();

let last = performance.now();
renderer.setAnimationLoop((now) => {
  const dt = Math.min(0.1, (now - last) / 1000); last = now;
  const s = sim.tick(dt);
  marker.position.set(s.player.x, 0.85, s.player.z);
  if (view === 'overview') { camera.position.set(140, 120, 175); camera.lookAt(45, 0, 65); }
  else if (view) { const [x, z, h] = view.split(',').map(Number); camera.position.set(x, h, z + h * 1.1); camera.lookAt(x, 0, z); }
  else { camera.position.set(s.player.x, 6, s.player.z + 9); camera.lookAt(s.player.x, 1.2, s.player.z); }
  renderer.render(scene, camera);
});

import { test } from 'node:test';
import assert from 'node:assert';
import * as THREE from 'three';
import { makePerson, pose, createCrowd, OUTFITS, PEOPLE } from '../src/render/people3d.js';

const CAST = ['general', 'officer', 'bodyguard', 'private', 'prisoner', 'executioner', 'cook', 'waiter', 'suit'];

test('every role in the cast has an outfit and builds a person about 1.6-2.6 m tall (hats included)', () => {
  for (const k of CAST) {
    assert.ok(OUTFITS[k], k);
    const p = makePerson(k, 1); p.updateMatrixWorld(true);
    const bb = new THREE.Box3().setFromObject(p);
    assert.ok(bb.min.y > -0.1 && bb.max.y > 1.6 && bb.max.y < 2.6, `${k} height (hat included; the shako plume is tallest) ${bb.max.y.toFixed(2)}`);
  }
});

test('every sim anim poses without error and changes the pose', () => {
  const p = makePerson('private', 2);
  const legAt = () => p.userData.j.LL.hp.rotation.x;
  pose(p, 'walk', 0.13); const w = legAt();
  pose(p, 'idle', 0.13); assert.notEqual(w, legAt());
  for (const a of ['idle', 'walk', 'march', 'sit', 'smoke', 'aim', 'down']) pose(p, a, 1);
  pose(p, 'down', 0); assert.ok(Math.abs(p.userData.j.body.rotation.x) > 1);
});

test('crowd: makes and frees figures by id; distant people skip animation and far ones are hidden', () => {
  const scene = new THREE.Scene(), crowd = createCrowd(scene);
  const mk = (id, x) => ({ id, outfit: 'private', x, z: 0, heading: 0, anim: 'walk', alive: true, conscious: true, hidden: false });
  const people = [mk('near', 5), mk('mid', PEOPLE.animNear + 10), mk('far', PEOPLE.animFar + 20), mk('gone', PEOPLE.hideBeyond + 50)];
  crowd.sync(people, { x: 0, z: 0 }, 1, 0);
  let animatedNear = 0, animatedFar = 0;
  for (let i = 0; i < 12; i++) {
    const before = { near: crowd.figs.get('near').root.userData.j.LL.hp.rotation.x, far: crowd.figs.get('far').root.userData.j.LL.hp.rotation.x };
    crowd.sync(people, { x: 0, z: 0 }, 1 / 30, 0.1 + i / 30);
    if (crowd.figs.get('near').root.userData.j.LL.hp.rotation.x !== before.near) animatedNear++;
    if (crowd.figs.get('far').root.userData.j.LL.hp.rotation.x !== before.far) animatedFar++;
  }
  assert.ok(animatedNear >= 10); assert.equal(animatedFar, 0);
  assert.equal(crowd.figs.get('gone').root.visible, false);
  crowd.sync(people.slice(0, 1), { x: 0, z: 0 }, 1 / 30, 1);
  assert.equal(crowd.figs.size, 1);
  assert.equal(scene.children.length, 1);
});

test('every outfit the sim uses has a look', async () => {
  const { default: SIM_OUTFITS } = await import('../data/outfits.json', { with: { type: 'json' } });
  for (const k of Object.keys(SIM_OUTFITS).filter((k) => !k.startsWith('$'))) assert.ok(OUTFITS[k], k);
});

test('suspicious people get a "!" over the head that reddens with suspicion', async () => {
  const { waryColor } = await import('../src/render/people3d.js');
  assert.equal(waryColor(0.1), null);
  assert.notEqual(waryColor(0.3), waryColor(0.9));
  const scene = new THREE.Scene(), crowd = createCrowd(scene);
  const p = { id: 'w', outfit: 'private', x: 1, z: 0, heading: 0, anim: 'idle', alive: true, conscious: true, hidden: false, suspicion: 0.6 };
  crowd.sync([p], { x: 0, z: 0 }, 0.1, 0);
  assert.ok(crowd.figs.get('w').wary.visible);
  crowd.sync([{ ...p, suspicion: 0 }], { x: 0, z: 0 }, 0.1, 0.1);
  assert.equal(crowd.figs.get('w').wary.visible, false);
});

test('perf: a person is at most 12 draw calls, and people in the same outfit share geometry', () => {
  for (const k of ['general', 'private', 'waiter', 'executioner']) {
    let meshes = 0; makePerson(k, 0).traverse((o) => { if (o.isMesh) meshes++; });
    assert.ok(meshes <= 12, `${k}: ${meshes} meshes`);
  }
  const geoOf = (p) => { const g = []; p.traverse((o) => o.isMesh && g.push(o.geometry)); return g; };
  const a = geoOf(makePerson('private', 3)), b = geoOf(makePerson('private', 3 + PEOPLE.skin.length));
  assert.ok(a.every((g, i) => g === b[i]));
});

test('every sim outfit key maps to an engine 1924 outfit or a stand-in', async () => {
  const { UNIFORM_MAP, engineOutfitOf, motionFor } = await import('../src/render/uniform_map.js');
  const { uniforms } = await import('../vendor/3d_engine/kits/1924/uniforms.js');
  const { staff } = await import('../vendor/3d_engine/kits/1924/staff.js');
  const keys = ['hero', 'prisoner', 'underwear', 'private', 'sergeant', 'colonel', 'general', 'line_cook', 'chef', 'bus_boy', 'server'];
  assert.deepEqual(Object.keys(UNIFORM_MAP).sort(), [...keys].sort());
  for (const k of keys) {
    const o = engineOutfitOf(k, { uniforms, staff });
    if (UNIFORM_MAP[k]) { assert.ok(o?.cut && o.colors?.primary, k); } else assert.equal(o, null);
  }
  const { cutRank } = await import('../vendor/3d_engine/tailored.js');
  const g = engineOutfitOf('general', { uniforms, staff });
  assert.ok(cutRank(g.cut, g.rank).sash, 'the general is drawn with the sash');
  assert.equal(motionFor({ alive: true, conscious: true, anim: 'drag' }).params.speed, 0.9);
  assert.equal(motionFor({ alive: false, conscious: false, anim: 'idle' }).action, 'fall_forward');
  assert.equal(motionFor({ alive: true, conscious: true, anim: 'seized', seized: true }).action, 'fall_forward');
  assert.equal(motionFor({ alive: true, conscious: true, anim: 'walk' }).action, 'run');
  assert.equal(motionFor({ alive: true, conscious: true, anim: 'idle', busy: { type: 'knockout' } }).action, 'tk_behind');
});

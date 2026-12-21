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
  assert.equal(g.colors.primary, '#ece6d6', 'the general is off-white, set through the engine colours option');
  const h = engineOutfitOf('hero', { uniforms, staff }), pr = engineOutfitOf('prisoner', { uniforms, staff });
  assert.equal(h.cut.tunic, 'tee'); assert.equal(h.cut.trousers, 'bloused'); assert.equal(h.colors.primary, uniforms.palettes.fatigues.primary, 'the hero wears the engine fatigues');
  assert.equal(pr.colors.primary, uniforms.palettes.prisoner.primary, 'the prisoner wears the faded fatigues');
  assert.equal(motionFor({ alive: true, conscious: true, anim: 'drag' }).params.speed, 1.1, 'dragging: the sim\'s carry speed');
  assert.equal(motionFor({ alive: false, conscious: false, anim: 'idle' }).action, 'td_fall_forward');
  assert.equal(motionFor({ id: 'v', alive: false, conscious: false }, null, 'td_fall_back').action, 'td_fall_back', 'stays down the way he fell');
  assert.equal(motionFor({ alive: true, conscious: true, anim: 'walk' }).action, 'move', 'the engine\'s locomotion blend');
  for (const [anim, speed] of [['walk', 1.4], ['jog', 3.2], ['sprint', 5.5], ['march', 1.0], ['run', 3.2]]) assert.equal(motionFor({ alive: true, conscious: true, anim }).params.speed, speed, `${anim} feeds the sim's speed`);
});

test('the player\'s timed actions play the engine takedowns, drag and short clips', async () => {
  const { scriptedActions } = await import('../src/render/uniform_map.js');
  const victim = { id: 'v', x: 0, z: 1, heading: 0 }; // facing away from the player at the origin
  const me = { id: 'player', x: 0, z: 0, heading: 0, busy: { type: 'knockout', targetId: 'v' } };
  const sc = scriptedActions(me, new Map([['v', victim], ['player', me]]));
  assert.equal(sc.get('player').action, 'td_behind'); assert.equal(sc.get('v').action, 'td_fall_forward'); assert.ok(sc.get('player').place);
  const front = scriptedActions({ ...me, z: 2, heading: Math.PI }, new Map([['v', victim]]));
  assert.equal(front.get('v').action, 'td_fall_back');
  assert.equal(scriptedActions({ id: 'player', busy: { type: 'take_outfit' } }, new Map()).get('player').action, 'change_outfit');
  const drag = scriptedActions({ id: 'player', carrying: 'v' }, new Map([['v', victim]]));
  assert.deepEqual([drag.get('player').action, drag.get('v').action], ['drag', 'dragged']);
});

test('the actions a walking or standing person asks for exist in the engine locomotion set, and the hero\'s gait picks the pace', async () => {
  const { motionFor } = await import('../src/render/uniform_map.js');
  const { locomotionActions, LOCOMOTION } = await import('../vendor/3d_engine/locomotion.js');
  const { moveActions } = await import('../vendor/3d_engine/moves.js');
  const actions = { ...locomotionActions(), ...moveActions() };
  for (const anim of ['idle', 'walk', 'march', 'run', 'jog', 'sprint', 'drag', 'crouch']) assert.ok(actions[motionFor({ alive: true, conscious: true, anim }).action], `${anim} has an engine action`);
  const speeds = ['walk', 'jog', 'sprint'].map((anim) => motionFor({ alive: true, conscious: true, anim }).params.speed);
  assert.equal(motionFor({ alive: true, conscious: true, anim: 'crouch' }).action, 'crouch_walk');
  assert.equal(motionFor({ alive: true, conscious: true, anim: 'crouch' }).params.speed, 0.7);
  assert.ok(speeds[0] < speeds[1] && speeds[1] < speeds[2], 'walk < jog < sprint');
  assert.ok(Math.abs(speeds[2] - LOCOMOTION.speeds.sprint) < 1e-9 && speeds[0] === 1.4, 'the sim\'s speeds match the engine\'s named paces');
});

test('everyone draws a tan shade from one shared range, by id alone: nothing ties tone to side, rank or role', async () => {
  const { skinFor } = await import('../src/render/uniform_map.js');
  const { crowdShade } = await import('../vendor/3d_engine/crowd_skin.js');
  const { createSim } = await import('../src/sim/index.js'), people = createSim({ seed: 1 }).state.people;
  assert.ok(people.length > 10);
  const ts = people.map((p) => skinFor(p.id).t);
  assert.ok(new Set(people.map((p) => skinFor(p.id).skinTint)).size > people.length / 2, 'varied person to person');
  assert.ok(Math.max(...ts) - Math.min(...ts) > 0.5, 'a wide spread inside the range');
  assert.ok(people.every((p) => skinFor(p.id).skin === 'medium' && /^#[0-9a-f]{6}$/.test(skinFor(p.id).skinTint)), 'one base texture, a tint each');
  assert.deepEqual(skinFor('guard_1'), skinFor('guard_1'), 'the same person always gets the same shade');
  assert.notEqual(crowdShade(0), crowdShade(1));
  const mean = (list) => list.reduce((a, p) => a + skinFor(p.id).t, 0) / list.length;
  const roles = [...new Set(people.map((p) => p.role))].map((r) => people.filter((p) => p.role === r)).filter((l) => l.length >= 4);
  for (const l of roles) assert.ok(Math.abs(mean(l) - mean(people)) < 0.3, `${l[0].role}s sit around the crowd's mean (not a shade of their own)`);
});

test('the opening wall climb plays the engine climb clip for the retaining wall', async () => {
  const { motionFor } = await import('../src/render/uniform_map.js');
  const { moveActions } = await import('../vendor/3d_engine/moves.js');
  const { TOWN3D } = await import('../src/render/town3d.js');
  const Q = TOWN3D.retaining, R = { a: { x: 20, z: 30 }, b: { x: 34, z: 30 }, height: Q.height, top: Q.height + Q.capHeight, thick: Q.thick }; // as buildTown3D reports it
  const { introAt, INTRO } = await import('../src/render/intro.js');
  const at = introAt(INTRO.walkSeconds + 0.5, R, { x: R.a.x + 5, z: R.a.z + 2 });
  const m = motionFor({ alive: true, conscious: true, ...at });
  assert.ok(/^climb_\d+$/.test(m.action) && moveActions()[m.action], `${m.action} is an engine climb action`);
});

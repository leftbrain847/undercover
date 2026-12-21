// The pad offers dress_comrade on ◀ ahead of take_outfit, and the exit marker shows at state.entry (3D and minimap)
import { test } from 'node:test';
import assert from 'node:assert';
import * as THREE from 'three';
import { createSim } from '../src/sim/index.js';
import { makeTown } from '../src/town/world.js';
import { armTargets, armWords, fireWord, PAD_ARMS } from '../src/render/flick_pad.js';
import { createExitMarker } from '../src/render/exit_marker.js';
import { EXIT_MARKER } from '../src/render/config.js';
import { mapMarks } from '../src/render/minimap.js';

const town = makeTown();
const who = (s, id) => s.people.find((p) => p.id === id);
const runTo = (sim, min) => { let s = sim.state; while (s.clockMin < min && !s.over) s = sim.tick(1); return s; };

test('◀ maps dress_comrade ahead of take_outfit, with its arm word', () => {
  assert.deepEqual(PAD_ARMS.find((a) => a.arm === 'left').types, ['dress_comrade', 'take_outfit']);
  const body = { id: 'b', x: 0, z: 1, alive: true, conscious: false }, me = { x: 0, z: 0, heading: 0 };
  const both = [{ type: 'dress_comrade', targetId: 'b' }, { type: 'take_outfit', targetId: 'b' }];
  const t = armTargets(both, me, [body]);
  assert.equal(t.left.type, 'dress_comrade', 'dress first when both are offered');
  assert.equal(armWords(t).left, 'Dress comrade');
  assert.equal(fireWord(t.left, 'left'), 'Dress comrade');
  assert.equal(armTargets([both[1]], me, [body]).left.type, 'take_outfit', 'take outfit when there is no comrade to dress');
});

test('with the real sim: the pad offers ◀ dress comrade beside the freed comrade and a downed body', () => {
  const sim = createSim({ town, config: { debug: { invisiblePlayer: true } } }); let s = runTo(sim, 6.6);
  for (const id of ['escort_1', 'escort_2']) { s = sim.teleport(who(s, id)); sim.act({ type: 'knockout', targetId: id }); s = sim.tick(1.8); }
  sim.teleport(who(s, 'prisoner')); sim.act({ type: 'free', targetId: 'prisoner' }); sim.tick(1.8);
  const p = who(sim.state, 'prisoner'), b = who(sim.state, 'escort_2');
  sim.teleport({ x: (p.x + b.x) / 2, z: (p.z + b.z) / 2 });
  const s2 = sim.state, t = armTargets(sim.nearby(), s2.player, s2.people);
  assert.equal(t.left?.type, 'dress_comrade');
  assert.equal(t.left.targetId, 'escort_2');
  assert.ok(sim.act({ type: t.left.type, targetId: t.left.targetId }), 'the pad\'s action runs in the sim');
});

test('the exit marker sits at state.entry, is hidden without one, and breathes', () => {
  const sim = createSim({ town }), e = sim.state.entry;
  const m = createExitMarker();
  assert.equal(m.group.visible, false);
  m.update(e, 0); assert.equal(m.group.visible, true);
  assert.deepEqual([m.group.position.x, m.group.position.z], [e.x, e.z]);
  const o0 = m.group.children[0].material.opacity; m.update(e, 0.25 / EXIT_MARKER.pulse.hz); assert.notEqual(m.group.children[0].material.opacity, o0, 'the glow pulses');
  m.update(e, 0, true, { x: e.x + 2, z: e.z }); assert.equal(m.group.children[1].visible, false, 'the pole fades out when the camera is close');
  m.update(e, 0, true, { x: e.x + 30, z: e.z }); assert.equal(m.group.children[1].visible, true, 'and shows from a distance');
  m.update(e, 0, false); assert.equal(m.group.visible, false, 'hidden in rooms');
  m.update(null); assert.equal(m.group.visible, false);
  const box = new THREE.Box3().setFromObject(m.group);
  assert.ok(box.min.y >= 0 && box.max.y > 3, 'a ring on the ground and a beam above it');
});

test('the minimap marks the exit at state.entry, fixed, beside the people and you', () => {
  const s = { player: { x: 1, z: 2, heading: 0 }, objectives: [], entry: { x: 40, z: 9 }, people: [] };
  const m = mapMarks(s), ex = m.find((k) => k.kind === 'exit');
  assert.deepEqual([ex.x, ex.z], [40, 9]);
  assert.equal(m.at(-1).kind, 'me');
  assert.ok(!mapMarks({ ...s, entry: undefined }).some((k) => k.kind === 'exit'), 'no entry, no mark');
  assert.deepEqual(mapMarks(createSim({ town }).state).find((k) => k.kind === 'exit') && 1, 1, 'the sim state carries an entry the map picks up');
});

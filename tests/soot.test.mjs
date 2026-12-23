// The soot on whoever stood near the cannon, and the small things he does with it (src/render/ash.js, falls.js).
import { test } from 'node:test';
import assert from 'node:assert';
import * as THREE from 'three';
import { ASH as A, ashed, ashKind, skinCover } from '../src/render/ash.js';
import { FALLS, createFalls, poseFalls } from '../src/render/falls.js';

test('soot is a light or mid grey, never black or brown', () => {
  const rgb = [1, 3, 5].map((i) => parseInt(A.color.slice(i, i + 2), 16));
  assert.ok(Math.min(...rgb) >= 0x88 && Math.max(...rgb) <= 0xd8, A.color); assert.ok(Math.max(...rgb) - Math.min(...rgb) <= 24, 'grey');
});

test('on skin it is only small patches: at most 35% of the face, never all of the colour, and eyes are left alone', () => {
  assert.ok(A.skin.cover <= 0.35); assert.ok(skinCover(A) <= A.skin.cover, `${skinCover(A)}`); assert.ok(A.skin.strength < 1 && A.wash < 0.5);
  for (const n of ['eyes', 'eye', 'pistol_steel', '']) assert.equal(ashKind({ name: n }), null, n);
  assert.deepEqual(['body', 'body_lod2', 'body_gear', 'hair_crop'].map((name) => ashKind({ name })), ['skin', 'skin', 'cloth', 'hair']);
  const own = new THREE.MeshStandardMaterial({ color: '#ffffff' }), shader = { uniforms: {}, vertexShader: '#include <skinning_vertex>', fragmentShader: '#include <color_fragment>' };
  const k = ashed(THREE, own, 'skin', { uAshBlink: { value: 0 } }, A); k.onBeforeCompile(shader);
  assert.equal(k.color.getHexString(), 'ffffff', 'his own colour is never darkened'); assert.ok(shader.fragmentShader.includes('mix(diffuseColor.rgb') && !shader.fragmentShader.includes('),0.3000))'), 'no grey wash over skin');
});

test('the one left standing coughs, blinks slowly once and wears his cap crooked, with his own eyes', () => {
  const F = FALLS.cannon, falls = createFalls(), s = { sprung: ['cannon'], felled: {}, people: [], player: {} }, anchors = { ground: () => 0, cannon: { x: 0, z: 0 } };
  const ortiz = { id: 'bodyguard_1', x: 3, z: 0, alive: true };
  falls.update(s, 0);
  let now = 0; const at = (age) => { falls.update(s, age - now); now = age; return poseFalls([ortiz], s, falls, anchors).people[0]; };
  const cough = at(F.cough.at[0] + F.cough.lasts / 2); assert.ok(cough.pitch > 0.05 && cough.crooked && cough.blink === 0 && !('eyes' in cough));
  assert.equal(at((F.blink[0] + F.blink[1]) / 2).blink, 1); assert.equal(at(F.blink[1] + 0.05).blink, 0);
});

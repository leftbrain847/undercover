import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { AFAR, createAfar, farThings, hideFarFolk } from '../src/render/afar.js';

test('what is far goes, sooner from indoors, and nothing on the line flickers', () => {
  const o = { visible: true }, A = createAfar([{ o, kind: 'goods', x: 0, z: 0, r: 0 }]), at = (d, inside) => { A.update({ x: d, z: 0 }, inside); return o.visible; };
  assert.ok(at(AFAR.goods.out - 1, false)); assert.ok(at(AFAR.goods.out + 1, false), 'still there a little past the line'); assert.ok(!at(AFAR.goods.out + 4, false)); assert.ok(!at(AFAR.goods.out + 1, false), 'and not back until inside it');
  assert.ok(at(5, true)); assert.ok(!at(20, true));
});

test('indoors only the room, you and whoever is close are drawn; outdoors everybody', () => {
  const P = [{ id: 'player', x: 0, z: 0 }, { id: 'cook', x: 90, z: 0, at: {} }, { id: 'guard', x: 60, z: 0 }, { id: 'doorman', x: 6, z: 0 }], me = { x: 0, z: 0 };
  assert.equal(hideFarFolk(P, me, false), P); assert.deepEqual(hideFarFolk(P, me, true).map((p) => !!p.hidden), [false, false, true, false]); assert.ok(!P[2].hidden, 'the sim\'s own people are not touched');
});

test('the stalls\' goods, the carts and the buildings\' trim are looked after', () => {
  const town = new THREE.Group(), kit = new THREE.Group(), box = (n, x) => { const m = new THREE.Mesh(new THREE.BoxGeometry(2, 2, 2)); m.name = n; m.position.x = x; return m; };
  town.add(box('market_goods', 10), box('facade_solid', 40)); kit.add(box('street_cart_1', 5), box('street_lamp_1', 7)); assert.deepEqual(farThings(town, kit).map((q) => [q.kind, q.x]), [['goods', 10], ['trim', 40], ['carts', 5]]);
});

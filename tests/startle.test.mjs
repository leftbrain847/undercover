import test from 'node:test';
import assert from 'node:assert/strict';
import { startleFace, STARTLE } from '../src/render/startle.js';

test('calm faces stay neutral', () => {
  assert.equal(startleFace(0), null);
  assert.equal(startleFace(STARTLE.at - 0.01), null);
  assert.equal(startleFace(undefined), null);
});
test('a suspicious face turns startled and grows to full', () => {
  const a = startleFace(STARTLE.at)[STARTLE.look], b = startleFace(1)[STARTLE.look];
  assert.ok(a > 0 && a < b && b <= 1);
});

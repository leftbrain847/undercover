import { test } from 'node:test';
import assert from 'node:assert';
import { createGovernor, PERF } from '../src/render/perf.js';

test('resolution steps down on slow frames, never below the floor, and back up with headroom', () => {
  const g = createGovernor(2);
  let changes = [];
  for (let i = 0; i < 400; i++) { const r = g.frame(40); if (r) changes.push(r); }
  assert.equal(changes[0], 2 - PERF.step);
  assert.equal(g.ratio, PERF.minRatio);
  for (let i = 0; i < 2000; i++) g.frame(8);
  assert.equal(g.ratio, PERF.maxRatio);
  const steady = createGovernor(1.5); for (let i = 0; i < 300; i++) assert.equal(steady.frame(16), null);
});

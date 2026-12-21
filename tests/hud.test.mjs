import { test } from 'node:test';
import assert from 'node:assert';
import { clockText, orderObjectives, scoreLines } from '../src/render/hud.js';
import { createSim } from '../src/sim/index.js';

test('clock counts down the 20 minutes until the truck leaves', () => {
  assert.equal(clockText(0), '20:00');
  assert.equal(clockText(1.5), '18:30');
  assert.equal(clockText(25), '0:00');
});

test('objectives show the general first, then the prisoner, then the officers', () => {
  const sim = createSim({ seed: 1 });
  const ids = orderObjectives(sim.tick(0).objectives).map((o) => o.id);
  assert.match(ids[0], /general/); assert.match(ids[1], /prisoner/);
  assert.ok(ids.length >= 3);
});

test('end screen score lines come from the sim\'s score parts, zeros dropped', () => {
  const lines = scoreLines({ parts: { kill_general: 5000, alarms: -200, shots: 0 }, total: 4800 });
  assert.deepEqual(lines, [['General eliminated', 5000], ['Alarms raised', -200]]);
});

test('a full run ends with an over state the end screen can read', () => {
  const sim = createSim({ seed: 1 });
  let s; for (let i = 0; i < 260 && !s?.over; i++) s = sim.tick(5);
  assert.ok(s.over, 'run ends by minute 20');
  assert.ok(typeof s.over.score.total === 'number' && s.over.score.rating);
  assert.ok(Array.isArray(s.over.objectives));
});

test('map marks every target and the prisoner, crosses out a downed target, and shows you', async () => {
  const { mapMarks, toMap } = await import('../src/render/minimap.js');
  const s = { player: { x: 1, z: 2, heading: 0 }, objectives: [], people: [
    { id: 'g', role: 'target', x: 5, z: 5, alive: true, conscious: false }, { id: 'c', role: 'target', x: 6, z: 6, alive: true, conscious: true },
    { id: 'p', role: 'prisoner', x: 7, z: 7, alive: true, conscious: true, seized: false }, { id: 'x', role: 'guard', x: 0, z: 0, alive: true, conscious: true }] };
  const m = mapMarks(s);
  assert.deepEqual(m.map((k) => k.kind), ['target', 'target', 'prisoner', 'me']);
  assert.equal(m[0].down, true); assert.equal(m[1].down, false);
  assert.deepEqual(toMap({ minX: -5, minZ: -5, maxX: 95, maxZ: 145 }, 100, 95, 145), { x: 100, y: 150 });
});

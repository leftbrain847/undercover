import test from 'node:test';
import assert from 'node:assert/strict';
import { styled, WALKS } from '../src/render/uniform_map.js';
import { GAIT_STYLE_NAMES } from '../vendor/3d_engine/gait_styles.js';

test('walks: officers stroll, soldiers march, cooks drag their feet, the prisoner limps; a run is a run, and you walk like yourself', () => {
  const m = (speed = 1.3) => ({ action: 'move', params: { speed } }), as = (p, v) => styled(m(v), { id: 'x', anim: 'walk', ...p }).action;
  assert.equal(as({ role: 'target', outfit: 'general' }), 'stroll'); assert.equal(as({ role: 'escort', anim: 'march' }), 'march'); assert.equal(as({ role: 'staff', outfit: 'chef' }), 'tired'); assert.equal(as({ role: 'prisoner' }, 1), 'limp');
  assert.equal(as({ role: 'target' }, 3), 'move'); assert.equal(as({ id: 'player', role: 'target' }), 'move'); assert.equal(styled({ action: 'talk' }, { role: 'target' }).action, 'talk');
  assert.ok(new Set([0, 1, 2, 3, 4, 5].map((n) => styled(m(), { id: 'f', anim: 'walk' }, n).action)).size > 2, 'the street does not walk alike');
  for (const w of [WALKS.march, ...Object.values(WALKS.roles), ...Object.values(WALKS.outfits), ...WALKS.folk]) assert.ok(w === 'move' || GAIT_STYLE_NAMES.includes(w), w);
});

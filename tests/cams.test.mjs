import { test } from 'node:test';
import assert from 'node:assert';
import { undercoverCams } from '../src/render/cams.js';
import { CAMERA_RANGES } from '../src/render/config.js';
import { overrideCamera, adjustRanges, sliderRange, sliderValue, adjustDefault, parseCustomView, viewAdjust, subjectProjectionShift } from '../vendor/3d_engine/camera_views.js';

const C = undercoverCams(), pos = { x: 0, y: 8.5, z: 9 }, look = { x: 0, y: 1, z: 0 };

test('Undercover camera ranges: zoom 0.5 to 2.5, height -1.5 to +12 m, player 20 to 80% (default 33)', () => {
  assert.deepEqual([C.adjust.zoom.min, C.adjust.zoom.max], [0.5, 2.5]);
  assert.deepEqual([C.adjust.height.min, C.adjust.height.max], [-1.5, 12]);
  assert.deepEqual([C.adjust.subject.min, C.adjust.subject.max, C.adjust.subject.default], [20, 80, 33]);
  assert.deepEqual(CAMERA_RANGES, { zoom: [0.5, 2.5], heightM: [-1.5, 12], subjectPct: [20, 80, 33] }, 'they live in the config object and go through the engine\'s ranges option');
  assert.deepEqual(adjustRanges(C), { zoom: { min: 0.5, max: 2.5, step: 0.01 }, heightM: { min: -1.5, max: 12, step: 0.5 }, subjectPct: C.adjust.subject }, 'what the engine says the sliders show');
});

test('the sliders show the whole range, not the engine\'s first third', () => {
  assert.deepEqual(sliderRange(C.adjust.zoom, C), { min: 0.5, max: 2.5, step: 0.01 });
  assert.deepEqual(sliderRange(C.adjust.height, C), { min: -1.5, max: 12, step: 0.5 });
  assert.equal(sliderValue(C.adjust.height, 1, C), 12); assert.equal(sliderValue(C.adjust.zoom, 0, C), 0.5);
});

test('zoom and height are held to the ranges whatever camera you start from', () => {
  for (const [p, l] of [[pos, look], [{ x: 0, y: 1.9, z: 3.2 }, { x: 0, y: 1.55, z: 4 }], [{ x: 0, y: 22, z: 2 }, { x: 0, y: 0, z: 0.5 }]]) {
    const at = (zoom, heightM) => overrideCamera(p, l, { zoom, heightM }, C);
    assert.ok(Math.abs(at(9, 0).y - (l.y + (p.y - l.y) * 2.5)) < 1e-9, 'zoom stops at 2.5x');
    assert.ok(Math.abs(at(0.01, 0).y - (l.y + (p.y - l.y) * 0.5)) < 1e-9, 'zoom stops at 0.5x');
    assert.ok(Math.abs(at(1, 99).y - (p.y + 12)) < 1e-9, 'height stops at +12 m');
    assert.ok(Math.abs(at(1, -99).y - (p.y - 1.5)) < 1e-9, 'height stops at -1.5 m');
  }
});

test('the player sits at 33% by default and a saved view is held to 20 to 80%', () => {
  assert.equal(adjustDefault(C).subjectPct, 33);
  assert.equal(viewAdjust(null, C).subjectPct, 33);
  const lo = parseCustomView({ preset: 'raised', zoom: 1, heightM: 0, subjectPct: 5 }, C), hi = parseCustomView({ preset: 'raised', zoom: 1, heightM: 0, subjectPct: 99 }, C);
  assert.equal(viewAdjust(lo, C).subjectPct, 20); assert.equal(viewAdjust(hi, C).subjectPct, 80);
  assert.ok(Math.abs(subjectProjectionShift(20, C)) > 0 && subjectProjectionShift(33, C) !== subjectProjectionShift(80, C));
});

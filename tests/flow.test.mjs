import { test } from 'node:test';
import assert from 'node:assert';
import { FLOW, flowCount, flowWarmth, flowFreq, warmColor, createFlowSound } from '../src/render/flow.js';
import { drawPad } from '../src/render/pad_draw.js';

test('the flow count is read from state.flow (number or { count }) or stats, and is 0 when absent', () => {
  assert.equal(flowCount({ flow: 3 }), 3); assert.equal(flowCount({ flow: { count: 2 } }), 2); assert.equal(flowCount({ stats: { flow: 4 } }), 4);
  assert.equal(flowCount({}), 0); assert.equal(flowCount(null), 0); assert.equal(flowCount({ flow: -1 }), 0); assert.equal(flowCount({ flow: 'x' }), 0);
});

test('warmth and pitch rise with the count and stop at the cap; the warmth stays a touch', () => {
  assert.equal(flowWarmth(0), 0);
  for (let n = 1; n <= FLOW.maxCount + 3; n++) { assert.ok(flowWarmth(n) >= flowWarmth(n - 1)); assert.ok(flowFreq(n) >= flowFreq(n - 1)); }
  assert.equal(flowWarmth(99), FLOW.warmMax); assert.ok(FLOW.warmMax <= 0.5, 'a touch, not a colour change');
  assert.equal(flowFreq(1), FLOW.sound.baseHz); assert.equal(flowFreq(99), flowFreq(FLOW.maxCount));
  assert.equal(warmColor([255, 255, 255], [255, 214, 150], 0), 'rgb(255,255,255)');
  assert.equal(warmColor([255, 255, 255], [255, 214, 150], 1, 0.5), 'rgba(255,214,150,0.5)');
});

test('the tone sounds once per rise, rises in pitch, and stays silent on reset, steady counts and no audio', () => {
  const log = [];
  const ctx = { state: 'running', currentTime: 0, destination: {}, createOscillator: () => { const o = { frequency: {}, connect() {}, start() {}, stop() {} }; log.push(o); return o; },
    createGain: () => ({ gain: { setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {} }, connect() {} }) };
  const snd = createFlowSound(() => ctx);
  assert.equal(snd.onFlow(0), false);
  assert.equal(snd.onFlow(1), true); assert.equal(snd.onFlow(1), false, 'same count: no new sound');
  assert.equal(snd.onFlow(2), true); assert.equal(snd.onFlow(3), true);
  assert.equal(snd.onFlow(0), false, 'a reset is silent');
  assert.equal(log.length, 3);
  assert.ok(log[0].frequency.value < log[1].frequency.value && log[1].frequency.value < log[2].frequency.value, 'pitch rises');
  const none = createFlowSound(() => { throw new Error('no audio'); });
  assert.equal(none.onFlow(1), false); assert.equal(none.onFlow(2), false, 'stays silent once audio fails');
});

test('the lit arm is warmer with flow and unchanged without it', () => {
  const run = (warm) => {
    const strokes = [];
    const x = new Proxy({}, { get: (_, k) => (k === 'createLinearGradient' ? () => ({ addColorStop() {} }) : k === 'createPattern' ? () => null : () => {}),
      set: (_, k, v) => { if (k === 'strokeStyle') strokes.push(v); return true; } });
    globalThis.document ??= { createElement: () => ({ getContext: () => null, width: 0, height: 0 }) };
    drawPad(x, { x: 0, y: 0 }, { ready: { up: true }, lit: { arm: 'up', t: 0.2 }, warm });
    return strokes;
  };
  const plain = run(0), warm = run(flowWarmth(FLOW.maxCount));
  assert.ok(plain.includes('#ffffff'), 'the lit arm is white without flow');
  assert.ok(!warm.includes('#ffffff') && warm.some((c) => /^rgb\(255,2[0-4]\d,/.test(c) && c !== 'rgb(255,255,255)'), 'and warmer with flow');
  delete globalThis.document;
});

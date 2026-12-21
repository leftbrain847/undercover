import { test } from 'node:test';
import assert from 'node:assert';
import { uatOn, rewindTarget, createPause, PAUSE } from '../src/render/pause.js';
import { createSim } from '../src/sim/index.js';

test('rewind controls are on only with ?uat=1', () => {
  assert.equal(uatOn('?uat=1'), true); assert.equal(uatOn('?x=2&uat=1'), true);
  assert.equal(uatOn(''), false); assert.equal(uatOn('?uat=0'), false); assert.equal(uatOn('?uat='), false); assert.equal(uatOn(undefined), false);
});
test('rewind targets: back 10 s, back 1 min, never before the start', () => {
  assert.equal(rewindTarget(125, 10), 115); assert.equal(rewindTarget(125, 60), 65); assert.equal(rewindTarget(4, 10), 0);
});

// a stub DOM: every element is a recorder; querySelector gives one element per selector
function stubDom() {
  const made = [];
  const mk = () => { const e = { style: {}, _q: {}, _h: '', children: [], listeners: {}, textContent: '', className: '', value: '', max: '', checked: false,
    set innerHTML(v) { this._h = v; }, get innerHTML() { return this._h; }, append() {}, appendChild(c) { return c; }, remove() {},
    replaceChildren(...c) { this.children = c; }, addEventListener(t, f) { this.listeners[t] = f; }, getContext: () => null, clientWidth: 300, clientHeight: 170,
    querySelector(sel) { return (this._q[sel] ??= mk()); } }; made.push(e); return e; };
  Object.assign(globalThis, { document: { createElement: () => mk(), head: { appendChild() {} } }, devicePixelRatio: 1 });
  return { made, done: () => { delete globalThis.document; delete globalThis.devicePixelRatio; } };
}
const ctl = { autoCam: true, setAutoCam() {}, mode: 'raised' }, cams = { list: () => [], pick() {}, adjust() {} };

test('the pause sheet offers 1x, 2x, 4x and the pick sets the speed', () => {
  const d = stubDom();
  try {
    let speed = 1;
    const host = { appendChild: (r) => (host.root = r) };
    const p = createPause(host, { controls: ctl, cams, objectives: () => [], speed: { get: () => speed, set: (n) => { speed = n; } }, rewind: null });
    p.open();
    const row = host.root.querySelector('.speeds');
    assert.deepEqual(row.children.map((b) => b.textContent), ['1×', '2×', '4×']);
    assert.equal(row.children[0].className, 'on');
    row.children[2].onclick(); assert.equal(speed, 4);
    assert.equal(host.root.querySelector('.speeds').children[2].className, 'on', 'the pick is highlighted');
    assert.ok(!/Rewind/.test(host.root.innerHTML), 'no rewind section without uat');
  } finally { d.done(); }
});

test('with rewind on, the sheet has back 10 s, back 1 min and a scrubber that call rewind(t)', () => {
  const d = stubDom();
  try {
    let now = 125; const to = [];
    const host = { appendChild: (r) => (host.root = r) };
    const p = createPause(host, { controls: ctl, cams, objectives: () => [], speed: { get: () => 1, set() {} }, rewind: { now: () => now, to: (t) => { to.push(t); now = t; } } });
    p.open();
    assert.match(host.root.innerHTML, /Rewind/);
    const btns = host.root.querySelector('.rewinds').children;
    assert.deepEqual(btns.map((b) => b.textContent), ['Back 10 s', 'Back 1 min']);
    btns[0].onclick(); btns[1].onclick();
    assert.deepEqual(to, [115, 55]);
    const sc = host.root.querySelector('.scrub input'); sc.value = '20'; sc.listeners.change();
    assert.deepEqual(to, [115, 55, 20]);
  } finally { d.done(); }
});

test('speed multiplies the game time the sim is fed', () => {
  const a = createSim({ seed: 1 }), b = createSim({ seed: 1 });
  let sa, sb; for (let i = 0; i < 60; i++) { sa = a.tick(0.1); sb = b.tick(0.1 * 4); }
  assert.ok(Math.abs(sb.clockMin - 4 * sa.clockMin) < 0.01, `4x clock ${sb.clockMin} vs ${sa.clockMin}`);
});

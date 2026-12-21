import { test } from 'node:test';
import assert from 'node:assert';
import { createHud, endTitle, promptText, logSpot, logVisible, HUD, clockText, orderObjectives, scoreLines, currentGoal, shortLine, alertShown, objectiveLines } from '../src/render/hud.js';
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
  const lines = scoreLines({ parts: { take_general: 5000, alarms: -200, shots: 0 }, total: 4800 });
  assert.deepEqual(lines, [['Took down the general', 5000], ['Alarms raised', -200]]);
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

test('the HUD shows one goal: the first open primary objective in mission order', () => {
  const sim = createSim({ seed: 1 });
  const os = sim.tick(0).objectives, g = currentGoal(os);
  assert.match(g.id, /general/);
  const done = os.map((o) => (/general/.test(o.id) ? { ...o, status: 'done' } : o));
  assert.match(currentGoal(done).id, /prisoner/, 'the next goal once the general is done');
  assert.equal(currentGoal(os.map((o) => ({ ...o, status: 'done' }))), null);
});

test('log lines are cut short, the alert pill shows only when not calm, the pause sheet lists every objective', () => {
  assert.equal(shortLine('x'.repeat(300)).length, HUD.logChars); assert.ok(shortLine('x'.repeat(300)).endsWith('…'));
  assert.equal(shortLine('x'.repeat(100)).length, 100, 'a long line is kept whole and wrapped by the page, not cut');
  assert.equal(shortLine(' Halt! '), 'Halt!');
  assert.equal(alertShown('calm'), false); assert.equal(alertShown('suspicious'), true); assert.equal(alertShown('combat'), true);
  const sim = createSim({ seed: 1 }), os = sim.tick(0).objectives, lines = objectiveLines(os);
  assert.equal(lines.length, os.length); assert.ok(lines[0].text.startsWith('○ '));
});

test('log lines stay about 4 s, fade over the last second, and at most logMax show', () => {
  const es = [{ at: 0 }, { at: 1000 }, { at: 2000 }, { at: 3000 }];
  assert.equal(logVisible(es, 3500).length, HUD.logMax, 'only the newest few');
  assert.deepEqual(logVisible([{ at: 0 }], 2900).map((e) => e.opacity), [1]);
  assert.deepEqual(logVisible([{ at: 0 }], 3500).map((e) => e.opacity), [0], 'fading in the last second');
  assert.deepEqual(logVisible([{ at: 0 }], 3999).length, 1, 'still there at ~4 s');
  assert.equal(logVisible([{ at: 0 }], 4100).length, 0, 'gone after 4 s');
});

test('the log sits above the flick pad in portrait and landscape, left of the camera button, and wraps', async () => {
  const { controlSpots, PAD } = await import('../src/render/flick_pad.js');
  for (const [w, h] of [[430, 932], [932, 430]]) {
    const p = logSpot(w, h), sp = controlSpots(w, h), padTop = h - (sp.pad.y - PAD.outerR);
    assert.ok(p.bottom >= padTop + 8, `${w}x${h}: log bottom ${p.bottom} clears the pad ring top ${padTop}`);
    assert.ok(p.left + p.maxWidth <= w - HUD.logMarginPx && p.left >= HUD.logMarginPx);
  }
  assert.ok(logSpot(430, 932).maxWidth < 430 * 0.7, 'narrow enough to leave the right side (camera button) clear');
  assert.equal(shortLine('Halt! You there, stop right now and show your papers to the guard at the gate.').endsWith('…'), false);
});

test('score lines name each objective ("Took down Colonel Ruffo"), not its id, using the sim\'s real parts', () => {
  const sim = createSim({ seed: 1 });
  let s; for (let i = 0; i < 260 && !s?.over; i++) s = sim.tick(5);
  const os = [{ id: 'take_ruffo', label: 'Take down Colonel Ruffo' }, { id: 'take_general', label: 'Take down General Bombasto' }, { id: 'free_prisoner', label: 'Free your comrade before the execution' }];
  const lines = scoreLines({ parts: { take_ruffo: 1500, take_general: 5000, free_prisoner: 3000, alarms: -200 } }, undefined, os);
  assert.deepEqual(lines.map((l) => l[0]), ['Took down Colonel Ruffo', 'Took down General Bombasto', 'Freed your comrade', 'Alarms raised']);
  for (const [label] of scoreLines(s.over.score, undefined, s.over.objectives)) assert.ok(!/_/.test(label), `${label}: no raw ids on the end screen`);
});

test('the end title comes from over.result ("Mission complete"), else from the reason ("The truck has left")', () => {
  assert.equal(endTitle({ reason: 'truck_departed', result: 'complete' }), 'Mission complete');
  assert.equal(endTitle({ reason: 'exfil', result: 'complete' }), 'Mission complete');
  assert.equal(endTitle({ reason: 'truck_departed' }), 'The truck has left');
  assert.equal(endTitle({ reason: 'truck_departed', result: null }), 'The truck has left');
  assert.equal(endTitle({ reason: 'player_killed' }), 'Caught');
  assert.equal(endTitle(null), 'Mission over');
});

test('the slip-away prompt shows when state.prompt is set (string or { text }) and falls back to nothing', () => {
  assert.equal(promptText({ prompt: 'The general is down. Slip away.' }), 'The general is down. Slip away.');
  assert.equal(promptText({ prompt: { text: ' Slip away ' } }), 'Slip away');
  assert.equal(promptText({}), ''); assert.equal(promptText({ prompt: null }), ''); assert.equal(promptText(null), '');
});

test('the HUD DOM shows the title and the prompt from stub states', async () => {
  const made = [];
  const mk = () => { const e = { style: {}, _q: {}, textContent: '', innerHTML: '', append() {}, appendChild(c) { return c; }, remove() {}, addEventListener() {}, querySelector(sel) { return (this._q[sel] ??= mk()); } }; made.push(e); return e; };
  Object.assign(globalThis, { document: { createElement: () => mk(), head: { appendChild() {} } }, innerWidth: 430, innerHeight: 932 });
  try {
    const hud = createHud({ append() {} });
    const base = { clockMin: 3, alert: 'calm', player: { hp: 4 }, objectives: [], log: [] };
    hud.update({ ...base, prompt: 'Slip away.' }, 0);
    assert.ok(made.some((e) => e.textContent === 'Slip away.'), 'the prompt text is on the page');
    hud.update(base, 100);
    assert.ok(!made.some((e) => e.textContent === 'Slip away.'), 'and goes when state.prompt clears');
    hud.update({ ...base, over: { reason: 'truck_departed', result: 'complete', minute: 8, score: { total: 1, parts: {}, rating: 'Tourist' }, objectives: [] } }, 200);
    assert.ok(made.some((e) => /<h1>Mission complete<\/h1>/.test(e.innerHTML)), 'end title from over.result');
  } finally { delete globalThis.document; delete globalThis.innerWidth; delete globalThis.innerHeight; }
});

test('the end card shows the recap (over.recap) in order, and nothing when the sim gives none', async () => {
  const { recapLines } = await import('../src/render/hud.js');
  const sim = createSim({ seed: 1 });
  let s; for (let i = 0; i < 400 && !s?.over; i++) s = sim.tick(5);
  const real = recapLines(s.over);
  assert.ok(real.length >= 1 && real.length <= HUD.recapMax, 'the real run has a recap');
  assert.equal(real[real.length - 1].kind === 'end' || real.length === HUD.recapMax, true);
  const stub = recapLines({ recap: [{ min: 1, kind: 'spotted', text: 'Sgt. Vega spotted you.' }, { min: 2, kind: 'alarm', text: 'The alarm went up.' }, { text: '' }] });
  assert.deepEqual(stub.map((e) => e.text), ['Sgt. Vega spotted you.', 'The alarm went up.']);
  assert.deepEqual(recapLines({}), []); assert.deepEqual(recapLines(null), []);
  assert.equal(recapLines({ recap: Array.from({ length: 20 }, (_, i) => ({ text: `l${i}` })) }).length, HUD.recapMax);
  // on the card
  const made = [];
  const mk = () => { const e = { style: {}, _q: {}, textContent: '', innerHTML: '', append() {}, appendChild(c) { return c; }, remove() {}, addEventListener() {}, querySelector(x) { return (this._q[x] ??= mk()); } }; made.push(e); return e; };
  Object.assign(globalThis, { document: { createElement: () => mk(), head: { appendChild() {} } }, innerWidth: 430, innerHeight: 932 });
  try {
    const hud = createHud({ append() {} });
    hud.update({ clockMin: 8, alert: 'calm', player: { hp: 4 }, objectives: [], log: [], over: { reason: 'exfil', minute: 8, score: { total: 0, parts: {} }, objectives: [], recap: [{ text: 'Sgt. <Vega> spotted you.' }] } }, 0);
    const card = made.find((e) => /class="card"/.test(e.innerHTML))?.innerHTML ?? '';
    assert.match(card, /How it went/); assert.match(card, /Sgt\. &lt;Vega&gt; spotted you\./);
  } finally { delete globalThis.document; delete globalThis.innerWidth; delete globalThis.innerHeight; }
});

test('minimap turns so the camera view is up: spots ahead of the camera go up, you stay centred, N follows north', async () => {
  const { mapPoint, northPoint, MINIMAP, createMinimap } = await import('../src/render/minimap.js');
  const hero = { x: 10, z: 10 }, near = (a, b) => Math.abs(a - b) < 1e-9;
  for (const yaw of [0, 1, Math.PI / 2, 2.5, -2, Math.PI]) {
    const fx = -Math.sin(yaw), fz = -Math.cos(yaw); // where the camera looks
    const p = mapPoint(hero, yaw, hero.x + fx * 6, hero.z + fz * 6);
    assert.ok(near(p.x, 0) && p.y < 0, `yaw ${yaw}: 6 m ahead is straight up (${p.x.toFixed(2)}, ${p.y.toFixed(2)})`);
    const r = mapPoint(hero, yaw, hero.x - fz * 6, hero.z + fx * 6); // 6 m to the camera's right
    assert.ok(r.x > 0 && near(r.y, 0), `yaw ${yaw}: to the right is right`);
    const n = northPoint(yaw); assert.ok(near(Math.hypot(n.x, n.y), MINIMAP.sizePx / 2 - MINIMAP.north.insetPx));
  }
  assert.deepEqual(mapPoint(hero, 0.7, 10, 10), { x: 0, y: 0, clamped: false }, 'you are the centre');
  const far = mapPoint(hero, 0, 10, -500); assert.ok(far.clamped && Math.hypot(far.x, far.y) <= MINIMAP.sizePx / 2 - MINIMAP.edgePx + 1e-9, 'far marks stay on the rim');
  const n0 = northPoint(0); assert.ok(near(n0.x, 0) && n0.y < 0, 'facing north: N at the top');
  const n1 = northPoint(Math.PI / 2); assert.ok(n1.x > 0 && near(n1.y, 0), 'facing west: north is to the right');
  // drawing: a stub canvas records the calls
  const calls = [];
  const ctx = new Proxy({}, { get: (_, k) => (k === 'canvas' ? {} : (...a) => { calls.push([k, ...a]); }), set: () => true });
  const cv = () => ({ style: {}, width: 0, height: 0, getContext: () => ctx });
  Object.assign(globalThis, { document: { createElement: cv }, devicePixelRatio: 1 });
  try {
    const mm = createMinimap({ appendChild() {} }, { bounds: { minX: 0, minZ: 0, maxX: 100, maxZ: 150 }, roads: [], footprints: [] });
    calls.length = 0;
    mm.update({ player: { x: 50, z: 70, heading: 1 }, people: [], objectives: [] }, 0.5);
    assert.ok(calls.some((c) => c[0] === 'rotate' && Math.abs(c[1] - 0.5) < 1e-9), 'the town is turned by the camera yaw');
    assert.ok(calls.some((c) => c[0] === 'fillText' && c[1] === 'N'), 'the N marker is drawn');
    const half = MINIMAP.sizePx / 2, centred = calls.filter((c) => c[0] === 'translate' && c[1] === half && c[2] === half);
    assert.ok(centred.length >= 2, 'the hero and marks are drawn from the centre of the map');
  } finally { delete globalThis.document; delete globalThis.devicePixelRatio; }
});

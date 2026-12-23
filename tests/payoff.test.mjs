// The payoff shot (src/render/payoff.js): one per accident that takes somebody, the player safe while it plays, the run the same with or without it.
import { test } from 'node:test';
import assert from 'node:assert';
import { createSim } from '../src/sim/index.js';
import { PLAY, gameConfig, mergeConfig } from '../src/sim/config.js';
import { makeTown } from '../src/town/world.js';
import { PAYOFF, createPayoff, createPayoffSwitch, shotCamera, shotAnchor, viewFrom, cutsOf, shotLength, shotAge, bodyPoint } from '../src/render/payoff.js';
import DAY from '../data/day.json' with { type: 'json' };

const town = makeTown();
const offer = (sim, type) => sim.nearby().find((n) => n.type === type);
const accident = (id) => DAY.accidents.find((a) => a.id === id);
function loosen(sim, id) {
  const a = accident(id); sim.debug({ invisible: true });
  if (a.spot) sim.teleport({ x: 0, z: 0, room: a.room, inside: { x: a.spot[0], z: a.spot[1] } }); else sim.teleport(a.room ?? a.at);
  assert.ok(sim.act(offer(sim, 'sabotage')), id); for (let i = 0; i < 15; i++) sim.tick(0.2);
}
const to = (sim, minute) => { while (sim.state.clockMin < minute - 1e-9) sim.tick(0.2); }; // in the sim's own step, so a replay lands on the same numbers
/** Run a director up to `minute` in fixed frames, then its shot out (or skipped). Returns every shot that started. */
function play(sim, director, minute, { skip = false, frame = 0.2 } = {}) {
  const shots = []; let last = null;
  for (let i = 0; i < 40000 && (sim.state.clockMin < minute || director.shot); i++) {
    director.tick(frame, frame); const q = director.shot; if (q && q !== last) { shots.push(q.id); last = q; if (skip) director.skip(); }
  }
  return shots;
}

for (const [id, minute] of [['chandelier', 13.2], ['balcony_rail', 17.2], ['cannon', 8.6]]) test(`${id}: one shot when it takes somebody, and the sim clock does not move for it (watched or skipped)`, () => {
  for (const skip of [false, true]) {
    const sim = createSim({ town, config: gameConfig() }); loosen(sim, id); sim.teleport({ x: 85, z: 140 }); let held = 0;
    const director = createPayoff({ sim }); to(sim, minute - 0.3);
    while (!director.shot) director.tick(0.2); const at = sim.time;
    assert.equal(director.shot.id, id); if (skip) director.skip(); else while (director.shot) { director.tick(0.1, 0.1); held += 0.1; assert.equal(sim.time, at); }
    assert.equal(sim.time, at); if (!skip) assert.ok(Math.abs(held - PAYOFF.seconds) < 0.2, `${held}`);
    assert.deepEqual(play(sim, director, minute + 0.5), [], 'only once');
  }
});

test('a miss gets no shot, and neither does the switch turned off or a room that is not ready', () => {
  const miss = createSim({ town, config: gameConfig() }); loosen(miss, 'cannon'); miss.teleport({ x: 85, z: 140 });
  for (const p of DAY.accidents.find((a) => a.id === 'cannon').victims) assert.ok(miss.state.people.some((q) => q.id === p));
  const far = DAY.accidents.map((a) => (a.id === 'cannon' ? { ...a, radius: 0 } : a)), none = createSim({ town, config: gameConfig(), day: { ...DAY, accidents: far } }); none.debug({ invisible: true }); none.teleport('cannon'); none.act(offer(none, 'sabotage')); for (let i = 0; i < 15; i++) none.tick(0.2);
  to(none, 8.2); assert.deepEqual(play(none, createPayoff({ sim: none }), 8.6), []); assert.ok(none.state.sprung.includes('cannon'));
  for (const opts of [{ enabled: () => false }, { ready: () => false }]) { const sim = createSim({ town, config: gameConfig() }); loosen(sim, 'balcony_rail'); to(sim, 16.8); assert.deepEqual(play(sim, createPayoff({ sim, ...opts }), 17.2), []); }
});

/** Guards shooting at him as the salute cannon goes: a gun off a gate guard, the cannon stuffed, a shot in the air by the firing squad just before the minute. */
function firefight() {
  const sim = createSim({ town, seed: 3, config: mergeConfig(gameConfig(), { combat: { accuracy: 0.05 } }) });
  sim.debug({ invisible: true }); sim.tick(0.2); const g = sim.state.people.find((p) => p.id === 'gate_guard_1'); sim.teleport({ x: g.x - Math.sin(g.heading), z: g.z - Math.cos(g.heading) });
  sim.act(offer(sim, 'knockout')); for (let i = 0; i < 8; i++) sim.tick(0.2); sim.act(offer(sim, 'take_gun')); loosen(sim, 'cannon'); sim.teleport({ x: 85, z: 140 });
  to(sim, 8.35); const p = sim.state.people.find((q) => q.id === 'executioner'); sim.teleport({ x: p.x + Math.sin(p.heading) * 6, z: p.z + Math.cos(p.heading) * 6 }); sim.debug({ invisible: false });
  assert.ok(sim.act({ type: 'fire', ray: { o: { x: 0, y: 1.5, z: 0 }, d: { x: 0, y: 1, z: 0 } }, targets: [] }));
  return sim;
}
const norm = (v) => JSON.stringify(v, (k, x) => (typeof x === 'number' ? Math.round(x * 1e4) / 1e4 : x));
const picture = (sim) => { const s = sim.state; return norm({ t: sim.time, player: s.player, people: s.people, stage: s.stage, stats: s.stats, clock: s.clockMin }); };

test('mid-firefight: health, spot, every guard and his aim are as they were, watched or skipped, and the run goes on the same', () => {
  const runs = ['watched', 'skipped', 'off'].map((mode) => {
    const sim = firefight(), director = createPayoff({ sim, enabled: () => mode !== 'off' });
    let shooting = 0; for (let i = 0; i < 200 && !sim.state.sprung.length; i++) shooting += director.tick(0.2).shots.filter((q) => q.by !== 'player').length;
    assert.ok(shooting > 3, `guards were shooting (${shooting})`); assert.ok(sim.state.people.some((p) => p.anim === 'aim'), 'aiming');
    assert.equal(director.shot?.id, mode === 'off' ? undefined : 'cannon');
    const before = picture(sim);
    if (mode === 'watched') { let n = 0; while (director.shot) { director.tick(0.2, 0.1); assert.equal(picture(sim), before); n++; } assert.ok(n > 20); }
    if (mode === 'skipped') director.skip();
    assert.equal(picture(sim), before);
    let after = 0; const seen = []; for (let i = 0; i < 40; i++) { const q = director.tick(0.2).shots; after += q.length; seen.push(q.map((e) => `${e.by}:${e.hit}`).join()); }
    assert.ok(after > 0, 'and they go on shooting');
    return { seen, end: picture(sim) };
  });
  assert.deepEqual(runs[0], runs[2]); assert.deepEqual(runs[1], runs[2]); // aim timers and the dice too: what follows is the same shot for shot
});

test('rewind gives the same state for a run that had a shot in it', () => {
  const sim = createSim({ town, config: gameConfig() }); loosen(sim, 'balcony_rail'); sim.teleport({ x: 85, z: 140 }); to(sim, 16.8);
  const director = createPayoff({ sim }); assert.deepEqual(play(sim, director, 17.3), ['balcony_rail']);
  const t = sim.time, was = picture(sim); sim.rewind(t); assert.equal(picture(sim), was);
  sim.rewind(16.5 * 60); director.tick(0); assert.deepEqual(play(sim, director, 17.3), ['balcony_rail'], 'gone back before it, it plays again');
});

test('the switch is on by default and saved on the device', () => {
  const kept = {}, store = { getItem: (k) => kept[k] ?? null, setItem: (k, v) => { kept[k] = v; } };
  const sw = createPayoffSwitch(store); assert.ok(sw.on); sw.set(false); assert.equal(createPayoffSwitch(store).on, false); assert.equal(kept[PAYOFF.storageKey], '0');
  assert.ok(createPayoffSwitch({ getItem() { throw new Error('blocked'); }, setItem() {} }).on);
});

test('a room is asked for ahead of time and let go after; every accident has its shot; the view drawn is not the player\'s', () => {
  for (const a of DAY.accidents) assert.ok(PAYOFF.shots[a.id], a.id);
  const sim = createSim({ town, config: gameConfig() }); loosen(sim, 'chandelier'); sim.teleport({ x: 85, z: 140 }); const pins = [];
  const director = createPayoff({ sim, pin: (ids, on) => pins.push([on, ids[0], +sim.state.clockMin.toFixed(1)]) });
  play(sim, director, 13.2); assert.deepEqual(pins.map((p) => p.slice(0, 2)), [[true, 'room:dining'], [false, 'room:dining']]); assert.ok(pins[0][2] <= 13 - PAYOFF.pinAheadMin + 0.1);
  const world = { door: () => ({ x: 0, z: 0, heading: 0 }), room: () => ({ x: 5, z: 6, turn: 0, y: 1 }), object: () => ({ x: 0, z: 0 }), ground: () => 0 };
  for (const a of DAY.accidents) { const anchor = shotAnchor(a.id, world, [{ from: { x: 6, z: 0 } }]), c = shotCamera(a.id, anchor, 0.5); assert.ok(c.pos.every(Number.isFinite) && c.at.every(Number.isFinite) && c.fov > 0, a.id); }
  const v = viewFrom(sim.state, 'chandelier', { x: 5, z: 6 }); assert.equal(v.player.room, 'dining_room'); assert.equal(v.player.gun, null); assert.equal(sim.state.player.room, null);
});

test('a shot may be several cuts: about 3 s in all, each eased to its end, the age running on through them', () => {
  for (const id of Object.keys(PAYOFF.shots)) assert.ok(Math.abs(shotLength(id) - PAYOFF.seconds) < 0.11, `${id} ${shotLength(id)}`);
  const C = { ...PAYOFF, shots: { x: { cuts: [{ seconds: 1, camera: [0, 0, 1], look: [0, 0, 0], fov: 40, to: { fov: 60 } }, { seconds: 2, slow: 0.5, camera: [0, 0, 5], follow: 'victim', look: [0, 1, 0], fov: 50 }] } } }, a = { x: 0, y: 0, z: 0, heading: 0 };
  assert.equal(shotCamera('x', a, 0.5, C, 0).fov, 40); assert.equal(shotCamera('x', a, 0.5, C, 0.5).fov, 50); assert.equal(shotCamera('x', a, 0.5, C, 1.5).cut, 1);
  assert.deepEqual(shotCamera('x', a, 0.5, C, 1.5, () => ({ x: 2, y: 3, z: 4 })).at, [2, 4, 4], 'the look follows him'); assert.deepEqual(shotCamera('x', a, 0.5, C, 1.5).at, [0, 1, 0], 'nobody to follow: from the anchor');
  assert.ok(Math.abs(shotAge('x', 3, C) - (PAYOFF.slow + 1)) < 1e-9); assert.ok(shotAge('x', 2, C) > shotAge('x', 1, C));
});

test('one tap ends every cut at once', () => {
  const sim = createSim({ town, config: gameConfig() }); loosen(sim, 'balcony_rail'); sim.teleport({ x: 85, z: 140 }); const done = [];
  const director = createPayoff({ sim, onEnd: (id) => done.push(id) }); to(sim, 16.7); while (!director.shot) director.tick(0.2);
  director.tick(0.1, 0.1); director.skip(); assert.equal(director.shot, null); assert.deepEqual(done, ['balcony_rail']); assert.ok(cutsOf('balcony_rail').length > 1);
});

test('a followed body: the middle of a man standing or in the air, low on one who is down', () => {
  assert.equal(bodyPoint({ x: 0, y: 5, z: 0, heading: 0 }).y, 5 + PAYOFF.body.middle); assert.equal(bodyPoint({ x: 0, y: 0, z: 0, standing: false }).y, PAYOFF.body.lying);
  const flat = bodyPoint({ x: 0, y: 0, z: 0, heading: 0, pitch: Math.PI / 2, air: true }); assert.ok(Math.abs(flat.z - PAYOFF.body.middle) < 1e-9 && Math.abs(flat.y) < 1e-9);
});

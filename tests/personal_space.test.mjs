// Nobody walks or stands inside anybody (src/render/personal_space.js).
import { test } from 'node:test';
import assert from 'node:assert';
import { SPACE, createSpacing, createSlide } from '../src/render/personal_space.js';
import { createSim } from '../src/sim/index.js';
import { gameConfig } from '../src/sim/config.js';
import { makeTown } from '../src/town/world.js';
import { sceneOf, openAt } from '../src/render/view_state.js';
import { buildRooms, ROOMS } from '../src/render/rooms.js';
import { doorInside, roomOpen } from '../src/town/room_walk.js';

const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), DT = 1 / 30, man = (id, x, z, o = {}) => ({ id, x, z, heading: 0, anim: 'walk', alive: true, conscious: true, ...o });

test('two people walking straight at each other step round, keep apart, and go back to their own line', () => {
  const S = createSpacing(); let near = Infinity, step = 0, last = null, out;
  for (let t = 0; t < 8; t += DT) { out = S.update([man('a', 0, -4 + 1.4 * t), man('b', 0, 4 - 1.4 * t)], null, DT); near = Math.min(near, dist(...out)); if (last) step = Math.max(step, dist(out[0], last)); last = out[0]; }
  assert.ok(near > SPACE.gap * 0.8, `never closer than ${near.toFixed(2)} m`); assert.ok(step < (1.4 + SPACE.speed) * DT + 1e-6, 'no jumps'); assert.ok(Math.abs(out[0].x) < 0.05, 'back on his line');
});

test('people on one spot stand apart and settle; someone fixed, seated or down is not moved', () => {
  const S = createSpacing(), all = [0, 1, 2, 3].map((i) => man(`g${i}`, 5, 5, { anim: 'idle' })); let out, was; for (let i = 0; i < 90; i++) { was = out; out = S.update(all, null, DT); }
  for (const a of out) for (const b of out) if (a !== b) assert.ok(dist(a, b) > 0.5, `${dist(a, b)}`); for (let i = 0; i < 4; i++) assert.ok(dist(out[i], was[i]) < 0.01, 'at rest');
  const T = createSpacing(), r = T.update([man('s', 0, 0, { anim: 'sit' }), man('d', 0.1, 0, { conscious: false }), man('f', 0, 0.1), man('m', 0.1, 0.1)], null, 1, () => true, (p) => p.id === 'f'); assert.deepEqual(r.slice(0, 3).map((p) => [p.x, p.z]), [[0, 0], [0.1, 0], [0, 0.1]]); assert.ok(dist(r[3], r[2]) > 0.5);
});

test('someone walking into you goes round you; nobody is pushed into a wall', () => {
  const S = createSpacing(), me = { x: 0, z: 0 }; let near = Infinity; for (let t = 0; t < 6; t += DT) near = Math.min(near, dist(S.update([man('a', 0, -4 + 1.4 * t)], me, DT)[0], me)); assert.ok(near > 0.45, `${near}`);
  const W = createSpacing(), open = (x) => x < 0.2; for (let i = 0; i < 60; i++) for (const p of W.update([man('a', 0, 0, { anim: 'idle' }), man('b', 0.1, 0, { anim: 'idle' })], null, DT, open)) assert.ok(open(p.x));
});

test('your stick slides you round a person, a push away is never held, the comrade never blocks, and leaning gets you past', () => {
  const walk = (people, push, secs, from = { x: 0.1, z: -2 }) => { const S = createSlide(), me = { ...from }; let near = Infinity; for (let t = 0; t < secs; t += DT) { const mv = S.move(push, me, people, DT); me.x += mv.dx * 3.2 * DT; me.z += mv.dz * 3.2 * DT; near = Math.min(near, ...people.map((p) => dist(p, me))); } return { me, near }; };
  const g = man('g', 0, 0), r = walk([g], { dx: 0, dz: 1 }, 1.8); assert.ok(r.near > 0.45, `${r.near}`); assert.ok(r.me.z > 0.6, `got past: ${r.me.z}`);
  const away = createSlide().move({ dx: 0, dz: -1 }, { x: 0, z: -0.3 }, [g], DT); assert.deepEqual([away.dx, away.dz], [0, -1]);
  assert.ok(walk([man('prisoner', 0, 0)], { dx: 0, dz: 1 }, 1).me.z > 1);
  assert.ok(walk([man('l', -0.4, 0), man('r', 0.4, 0)], { dx: 0, dz: 1 }, 3, { x: 0, z: -2 }).me.z > 0.7, 'never shut in');
});

test('the real cast through the day: nobody outdoors is drawn inside anybody, and nobody strays far from where the game has him', () => {
  const town = makeTown(), sim = createSim({ town, config: gameConfig() }), S = createSpacing(); sim.debug({ invisible: true }); sim.teleport({ x: 86.2, z: 28.7 }); let raw = 0, bad = 0, n = 0;
  for (let t = 0; t < 780; t += 0.1) {
    const s = sim.tick(0.1), before = s.people.filter((p) => !p.room && !p.boarded && !p.escaped && p.alive && p.conscious), out = S.update(sceneOf(s, { x: 0, z: 0, y: 3, heading: 0 }, {}).people, null, 0.1, town.walkable); if (t < 5) continue;
    const on = out.filter((p) => !p.y && p.alive && p.conscious); for (let i = 0; i < on.length; i++) { assert.ok(dist(on[i], before.find((q) => q.id === on[i].id)) < 2.1, on[i].id); for (let j = i + 1; j < on.length; j++) { n++; if (dist(on[i], on[j]) < 0.4) bad++; } }
    for (let i = 0; i < before.length; i++) for (let j = i + 1; j < before.length; j++) if (dist(before[i], before[j]) < 0.4) raw++;
  }
  console.log(`# overlapping pairs: ${raw} as simulated, ${bad} as drawn, of ${n}`); assert.ok(raw > 100, 'the problem was real'); assert.ok(bad < raw * 0.02, `${bad} of ${raw} left`);
});

test('played frame by frame, nobody is drawn jumping: five stretches of the day, 20 to 40 s each', () => {
  const town = makeTown(), jumps = {}; let frames = 0;
  for (const [from, secs] of [[0.02, 20], [1, 40], [6.2, 40], [9, 20], [12, 20]]) {
    const sim = createSim({ town, config: gameConfig() }), S = createSpacing(), was = new Map(); sim.debug({ invisible: true }); sim.teleport({ x: 86.2, z: 28.7 }); while (sim.state.clockMin < from) sim.tick(0.5);
    for (let t = 0; t < secs; t += 1 / 60) {
      const s = sim.tick(1 / 60), out = S.update(sceneOf(s, { x: 0, z: 0, y: 3, heading: 0 }, {}).people, null, 1 / 60, town.walkable); frames++;
      for (const p of out) { if (p.y) continue; const q = s.people.find((r) => r.id === p.id), w = was.get(p.id); if (w && w.frame === frames - 1 && dist(w.sim, q) < 0.3 && dist(w.drawn, p) - dist(w.sim, q) > 0.12) jumps[p.id] = (jumps[p.id] ?? 0) + 1; was.set(p.id, { frame: frames, sim: { x: q.x, z: q.z }, drawn: { x: p.x, z: p.z } }); }
    }
  }
  assert.ok(Object.values(jumps).reduce((a, b) => a + b, 0) <= 3, JSON.stringify(jumps));
});

test('indoors too: someone walking about a room, a step above the street, keeps clear of you; the comrade gets out of your way at a jog', () => {
  const S = createSpacing(), me = { x: 0, z: 0 }; let p; for (let i = 0; i < 40; i++) [p] = S.update([man('prisoner', 0.05, 0, { y: 0.17, anim: 'idle' })], me, DT, () => true, () => false, 0.17); assert.ok(dist(p, me) > 0.5);
  const T = createSpacing(); let near = 9; for (let z = -2; z < 2; z += 3.2 * DT) near = Math.min(near, dist(T.update([man('prisoner', 0, 0, { anim: 'idle' })], { x: 0.05, z }, DT)[0], { x: 0.05, z })); assert.ok(near > 0.4, `${near}`);
});

test('however you shove him, the comrade is not left standing off a room\'s floor', () => {
  const rooms = buildRooms(), town = makeTown(); let edges = 0;
  for (const [key, R] of Object.entries(ROOMS.rooms)) {
    const room = R.rooms[0], y = rooms.frame(key).y ?? 0, open = openAt(key, room, rooms, town), [w, d] = R.size;
    for (let x = -w / 2; x <= w / 2; x += 0.5) for (let z = -d / 2; z <= d / 2; z += 0.5) {
      if (!roomOpen(room, x, z)) continue;
      for (const [ux, uz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        if (roomOpen(room, x + ux * 0.5, z + uz * 0.5)) continue; edges++; // a wall or furniture just behind him: shove him at it
        const S = createSpacing(), at = rooms.toWorld(key, { x, z }), me = rooms.toWorld(key, { x: x - ux * 0.05, z: z - uz * 0.05 }); let p; for (let i = 0; i < 30; i++) [p] = S.update([man('prisoner', at.x, at.z, { y })], me, DT, open, () => false, y);
        const q = rooms.toRoom(key, p); assert.ok(roomOpen(room, q.x, q.z), `${key} ${q.x.toFixed(2)},${q.z.toFixed(2)}`);
      }
    }
  }
  assert.ok(edges > 100, `${edges} edges`); assert.equal(openAt(null, null, rooms, town), town.walkable);
});

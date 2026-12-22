// J, 2026-12-22: footsteps carry half as far; a tackle he sees coming is a struggle you lose; the freed comrade runs with you
// and climbs out. All on the settings the page runs on (gameConfig).
import { test } from 'node:test';
import assert from 'node:assert';
import { createSim } from '../src/sim/index.js';
import { climbSpot } from '../src/sim/comrade.js';
import { lowStretches } from '../src/sim/perimeter.js';
import { gameConfig, mergeConfig, PLAY } from '../src/sim/config.js';
import { makeTown } from '../src/town/world.js';
import { seats } from '../src/town/room_walk.js';
import { buildRooms } from '../src/render/rooms.js';
import { buildTown3D } from '../src/render/town3d.js';
import { climbing, sceneOf } from '../src/render/view_state.js';
import { scriptedActions, motionFor } from '../src/render/uniform_map.js';

const town = makeTown(), game = (over = {}) => createSim({ town, config: mergeConfig(gameConfig(), over) });
const who = (sim, id) => sim.state.people.find((p) => p.id === id), dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const step = (sim, seconds, f = () => {}, dt = 0.1) => { let s; for (let t = 0; t < seconds - 1e-9; t += dt) { s = sim.tick(dt); f(s); } return s; };
const offer = (sim, type, id) => sim.nearby().find((n) => n.type === type && (!id || n.targetId === id));

test('footsteps carry half as far as before, the ring and the hearing alike', () => {
  const G = gameConfig(); assert.equal(G.noise.stepScale, 0.5);
  for (const [push, radius] of [[1, 4.5], [0.7, 2]]) {
    const sim = game(); sim.debug({ invisible: true }); sim.act({ type: 'move', dx: 0, dz: push }); const r = []; step(sim, 1.2, (s) => r.push(...s.noises.filter((n) => n.kind === 'step').map((n) => n.radius)));
    assert.ok(r.length && r.every((x) => x === radius), `${push}: ${r}`);
  }
  // the first footfall lands 5.6 m from a guard who can't see you: heard before, not now
  const hears = (cfg) => { const sim = createSim({ town, config: cfg }); sim.tick(0.2); const g = who(sim, 'gate_guard_1'); sim.debug({ invisible: true }); sim.teleport({ x: g.x, z: g.z + 3 }); sim.act({ type: 'move', dx: 0, dz: 1 }); step(sim, 0.5); return who(sim, 'gate_guard_1').override; };
  assert.equal(hears(PLAY), 'investigate'); assert.equal(hears(gameConfig()), null);
});

/** A rifle in hand, off a man tackled from behind. */
function armed(sim, id = 'gate_guard_1') { sim.debug({ invisible: true }); const g = who(sim, id); sim.teleport({ x: g.x - Math.sin(g.heading), z: g.z - Math.cos(g.heading) }); sim.act(offer(sim, 'knockout', id)); step(sim, 1.6); sim.act(offer(sim, 'take_gun', id)); }

/** In front of a guard who has had a good look at you. */
function faced(sim, id = 'door_guard') {
  sim.tick(0.2); const g = who(sim, id); sim.teleport({ x: g.x + Math.sin(g.heading) * 1.4, z: g.z + Math.cos(g.heading) * 1.4 });
  for (let i = 0; i < 60 && who(sim, id).suspicion < 0.6; i++) sim.tick(0.1); return who(sim, id);
}

test('a tackle he sees coming: you wrestle, he throws you off, then he shouts; both of you are still on your feet', () => {
  const sim = game(), g = faced(sim); assert.ok(g.suspicion >= 0.5); const alarms = sim.state.stats.alarms, before = dist(sim.state.player, g);
  assert.ok(sim.act(offer(sim, 'knockout', g.id)), 'something happens'); assert.equal(sim.state.player.busy.type, 'struggle'); assert.equal(who(sim, g.id).seized, true);
  let near = Infinity, last = 0; const s1 = step(sim, 1.7, (s) => { last = dist(s.player, s.people.find((p) => p.id === g.id)); near = Math.min(near, last); }); assert.ok(near < 0.9, `hands on him: ${near}`); assert.equal(who(sim, g.id).alarmed, false, 'he has no breath to shout yet'); assert.ok(s1.player.busy);
  step(sim, 0.2); const p = who(sim, g.id), me = sim.state.player; assert.equal(me.busy, null); assert.ok(p.conscious && p.alarmed && !p.seized); assert.ok(sim.state.stats.alarms > alarms);
  assert.ok(last > 1.5 && last >= before - 0.1, `thrown back to ${last.toFixed(2)} m`); assert.ok(town.walkable(me.x, me.z)); assert.ok(sim.act({ type: 'move', dx: 1, dz: 0 }));
});

test('from behind he still goes down, and the struggle is drawn face to face', () => {
  const sim = game(); sim.debug({ invisible: true }); sim.tick(0.2); const g = who(sim, 'gate_guard_1'); sim.teleport({ x: g.x - Math.sin(g.heading), z: g.z - Math.cos(g.heading) });
  sim.act(offer(sim, 'knockout', g.id)); assert.equal(sim.state.player.busy.type, 'knockout'); step(sim, 1.4); assert.equal(who(sim, g.id).conscious, false);
  const me = { id: 'player', x: 0, z: 1.2, heading: Math.PI, busy: { type: 'struggle', targetId: 'v', progress: 0.2, reel: 0.9 } }, v = { id: 'v', x: 0, z: 0, heading: 2 };
  const a = scriptedActions(me, new Map([['player', me], ['v', v]])), late = scriptedActions({ ...me, busy: { ...me.busy, progress: 1 } }, new Map([['player', me], ['v', v]]));
  assert.equal(a.get('player').action, 'td_broken'); assert.equal(a.get('v').action, 'td_break_free'); assert.equal(a.get('v').fall, undefined, 'nobody falls');
  assert.ok(Math.abs(a.get('player').place.z - 0.8) < 1e-9 && Math.abs(late.get('player').place.z - 1.7) < 1e-9);
});

/** Free him on the march, both escorts down. */
function freed(sim = game()) {
  sim.debug({ invisible: true }); let s = sim.state; while (s.clockMin < 6.6) s = sim.tick(1);
  for (const id of ['escort_1', 'escort_2']) { sim.teleport(who(sim, id)); assert.ok(sim.act(offer(sim, 'knockout', id))); step(sim, 1.6); }
  sim.teleport(who(sim, 'prisoner')); assert.ok(sim.act(offer(sim, 'free'))); step(sim, 1.8); assert.ok(who(sim, 'prisoner').freed); return sim;
}
/** Walk the player along the town's own path, by the stick. */
function lead(sim, to, push, f = () => {}, until = 0.8) {
  const me = () => sim.state.player, pts = town.findPath(me(), to); let i = 1;
  for (let n = 0; n < 4000 && i < pts.length; n++) { const q = pts[i], m = me(), d = dist(q, m); if (d < 0.4) { i++; continue; } sim.act({ type: 'move', dx: ((q.x - m.x) / d) * push, dz: ((q.z - m.z) / d) * push }); f(sim.tick(0.05)); if (dist(me(), to) < until) break; }
  sim.act({ type: 'move', dx: 0, dz: 0 });
}

test('the freed comrade runs with you at your pace, never through a wall, then climbs out at the exit', () => {
  const sim = freed(), e = sim.state.entry; let worst = 0, sprinted = 0, n = 0, climbed = 0; const log = [];
  lead(sim, e, 1, (s) => { const p = s.people.find((q) => q.id === 'prisoner'); log.push(...s.log.map((l) => l.text)); if (p.climb) { climbed++; return; } if (dist(p, e) > 11) { n++; worst = Math.max(worst, dist(p, s.player)); if (p.anim === 'sprint' || p.anim === 'jog') sprinted++; const o = town.nearest(p.x, p.z); assert.ok(dist(o, p) < 0.45, `on open ground, give or take a corner: ${p.x},${p.z}`); } });
  assert.ok(n > 60, `a real run (${n} steps)`); assert.ok(worst < 9, `he kept up (${worst.toFixed(1)} m at most)`); assert.ok(sprinted / n > 0.7, `he ran (${(100 * sprinted / n) | 0}% of the way)`);
  const foot = climbSpot(town, { ...e, side: 'east' }, sim.config.freedPrisoner); step(sim, 6, (s) => { const p = s.people.find((q) => q.id === 'prisoner'); if (p.climb) { climbed++; assert.ok(dist(p, foot) < 0.05); assert.equal(p.anim, 'climb'); } });
  assert.ok(climbed > 15, 'he climbs, he does not vanish'); assert.equal(who(sim, 'prisoner').escaped, true); assert.equal(sim.state.over, null, 'you can stay and finish the job');
});

test('he creeps when you creep, waits when you stop, and comes through doors with you', () => {
  const sim = freed(); lead(sim, town.where('crate_plaza'), 0.6, () => {}, 3); step(sim, 4); const p = who(sim, 'prisoner');
  assert.ok(dist(p, sim.state.player) <= sim.config.freedPrisoner.gap + 0.7, `beside you: ${dist(p, sim.state.player)}`); assert.equal(p.anim, 'idle');
  const door = town.room('tribunal_room').door; sim.teleport({ x: door.x, z: door.z }); step(sim, 14); assert.ok(dist(who(sim, 'prisoner'), door) < 3, 'he finds his way to you however far you got'); const go = offer(sim, 'enter'); assert.ok(go); sim.act(go); step(sim, 4); let q = who(sim, 'prisoner'); assert.equal(q.room, sim.state.player.room); assert.ok(q.at, 'walking about inside');
  sim.act(offer(sim, 'exit')); step(sim, 2.5); q = who(sim, 'prisoner'); assert.equal(q.room, null); assert.ok(dist(q, sim.state.player) < 3);
});

test('the climb starts at the foot of the drawn low stretch and ends over it, on the ground outside', () => {
  const sim = game(), e = sim.state.entry, F = sim.config.freedPrisoner, foot = climbSpot(town, { ...e, side: 'east' }, F), br = buildTown3D(town, undefined, { entry: e }).info.breach; assert.ok(br, 'a low stretch is drawn');
  const mid = { x: (br.a.x + br.b.x) / 2, z: (br.a.z + br.b.z) / 2 }, ahead = (foot.x - mid.x) * Math.sin(foot.heading) + (foot.z - mid.z) * Math.cos(foot.heading), aside = (foot.x - mid.x) * Math.cos(foot.heading) - (foot.z - mid.z) * Math.sin(foot.heading);
  assert.ok(Math.abs(aside) < 1, `in line with it (${aside.toFixed(2)} m off)`); assert.ok(Math.abs(-ahead - br.thick / 2 - F.climb.face) < 0.06, `${ahead}`); assert.equal(br.height, F.climb.height);
  const at = (t) => climbing({ x: foot.x, z: foot.z, heading: foot.heading, climb: { t, ...F.climb } });
  assert.equal(motionFor({ ...at(1), alive: true, conscious: true }).action, 'climb_220'); assert.equal(Math.abs(at(2.2).y), 0); assert.ok(Math.abs(at(2.9).y + 2.2) < 1e-9);
  const drawn = sceneOf({ player: { room: null }, people: [{ id: 'prisoner', x: foot.x, z: foot.z, heading: foot.heading, room: null, alive: true, conscious: true, anim: 'climb', climb: { t: 1, ...F.climb } }] }, { x: 0, z: 0, y: 3, heading: 0 }, {}).people[0]; assert.equal(drawn.action, 'climb_220');
});

test('the exit is at the low stretch of the wall, and it is the only gap that is not the town gate', () => {
  const sim = game(), e = sim.state.entry, gaps = lowStretches(town); assert.equal(gaps.length, 1); assert.ok(Math.abs(e.z - gaps[0].z) < 1e-9); assert.ok(town.walkable(e.x, e.z));
  assert.deepEqual([sim.state.player.x, sim.state.player.z], [createSim({ town }).state.player.x, createSim({ town }).state.player.z], 'you still start in the same place');
});

test('a guard who has caught up with you stands off and faces you, never inside you', () => {
  const sim = game(), g = faced(sim, 'patrol_2'); sim.act(offer(sim, 'knockout', g.id)); let near = Infinity; step(sim, 1.9); step(sim, 2, (s) => { near = Math.min(near, dist(s.player, s.people.find((p) => p.id === g.id))); }); assert.ok(near > 1, `${near}`);
});

test('wrestling a leader who is running for the truck does not stop him for good', () => {
  const bang = (sim) => { armed(sim); assert.ok(sim.act({ type: 'fire', ray: { o: { x: 0, y: 1.5, z: 0 }, d: { x: 0, y: 1, z: 0 } }, targets: [] })); assert.equal(sim.state.stage, 'lockdown'); };
  const wrestle = (sim) => { for (let i = 0; i < 200; i++) { const g = who(sim, 'general'); if (!g.room && g.suspicion >= 0.5) { sim.teleport({ x: g.x + Math.sin(g.heading), z: g.z + Math.cos(g.heading) }); const o = offer(sim, 'knockout', 'general'); if (o && sim.act(o) && sim.state.player.busy.type === 'struggle') return true; } sim.teleport({ x: g.x + Math.sin(g.heading) * 1.2, z: g.z + Math.cos(g.heading) * 1.2 }); sim.tick(0.1); } return false; };
  const sim = game({ combat: { accuracy: 0 } }); sim.tick(0.2); bang(sim); sim.debug({ invisible: false }); assert.ok(wrestle(sim)); step(sim, 2); assert.equal(who(sim, 'general').override, 'evac'); sim.teleport({ x: 85, z: 140 }); step(sim, 120, () => {}, 0.2); assert.ok(who(sim, 'general').boarded || sim.state.over, 'he makes it to the truck');
});

test('with the comrade in the room, everyone is drawn where the game has them', () => {
  const rooms = buildRooms(), people = [['prisoner', 'prisoner', 'prisoner'], ['general', 'target', 'general'], ['waiter_2', 'staff', 'server'], ['bodyguard_1', 'bodyguard', 'sergeant'], ['bodyguard_2', 'bodyguard', 'sergeant'], ['escort_1', 'escort', 'private'], ['escort_2', 'escort', 'private']].map(([id, role, outfit]) => ({ id, role, outfit, room: 'dining_room', alive: true, conscious: true, x: 0, z: 0, heading: 0, at: id === 'prisoner' ? { x: 0.5, z: 2.2 } : null }));
  const sim = seats('dining_room', people), drawn = sceneOf({ player: { room: 'dining_room' }, people }, null, rooms).people; assert.equal(drawn.length, people.length);
  for (const p of drawn) { const q = rooms.toRoom('dining', p); assert.ok(dist(q, sim.get(p.id)) < 1e-6, p.id); }
});

test('close behind you he is within reach, so a body at your feet can dress him', () => { const C = game().config; assert.ok(C.freedPrisoner.gap < C.interact.reach); });

test('you climb the terrace wall, he goes round it: never through it, never standing in it', () => {
  const W = town.vaultWalls[0], z = W.a.z, half = W.thick / 2, sim = freed(); let climbs = 0;
  for (const x of [36, 38, 40, 42, 44, 46]) for (const side of [-1, 1]) {
    sim.teleport({ x, z: z + side * 5 }); step(sim, 20); sim.act({ type: 'move', dx: 0, dz: -side * 0.6 }); step(sim, 5, () => {}, 0.05); sim.act({ type: 'move', dx: 0, dz: 0 }); step(sim, 2);
    const v = offer(sim, 'vault'); if (!v || !sim.act(v)) continue; climbs++;
    step(sim, 8, (s) => { const p = s.people.find((q) => q.id === 'prisoner'); assert.ok(Math.abs(p.z - z) >= half || p.x <= W.a.x + 0.05 || p.x >= W.b.x - 0.05, `in the wall at ${p.x.toFixed(1)}, ${p.z.toFixed(1)}`); }, 0.05);
  }
  assert.ok(climbs >= 6, `${climbs} climbs`);
});

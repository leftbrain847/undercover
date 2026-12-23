// The general's house as one place: rooms that meet at their doors, a staircase you climb, and a day in which everyone gets where he is going on foot.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createSim } from '../src/sim/index.js';
import { gameConfig, PLAY } from '../src/sim/config.js';
import { HOUSE, HOUSE_ROOMS, fromHouse, houseFloors, inHouse, toHouse } from '../src/town/house.js';
import { roomGeometry } from '../src/town/room_walk.js';

const start = () => { const sim = createSim({ seed: 1, config: gameConfig() }); sim.debug({ invisible: true }); return sim; };
const F = houseFloors();

test('house: every room\'s stations can be reached on foot from the street door, and a place knows its room', () => {
  for (const r of ['kitchen', 'dining_room', 'general_quarters']) for (const s of roomGeometry(r).spots) { const w = F.path(HOUSE.inside, toHouse(r, s)); assert.ok(w, `${r} ${s.name}`); assert.equal(fromHouse(toHouse(r, s)).room, r); }
  assert.ok(F.path(HOUSE.inside, toHouse('balcony', { x: 1, z: 0.2 }))); for (const r of HOUSE_ROOMS) { const at = { x: 0.4, z: 0.3 }, q = fromHouse(toHouse(r, at)); if (r !== 'hall') { assert.equal(q.room, r); assert.ok(Math.hypot(q.at.x - at.x, q.at.z - at.z) < 1e-9); } }
});

test('house: with the stick you walk in, up the stairs, through the dining room and on to the balcony, and out again by the street door', () => {
  const sim = start(); sim.teleport({ x: 0, z: 0, room: 'hall' }); const seen = new Set(), here = () => toHouse(sim.state.player.room, sim.state.player.at);
  const to = (goal) => { const w = F.path(here(), goal); assert.ok(w); for (const q of w.slice(1)) for (let n = 0; n < 400; n++) { if (!sim.state.player.room) throw new Error(`out of the house on the way to ${JSON.stringify(q)} from ${JSON.stringify(w)}`); const me = here(), d = Math.hypot(q.x - me.x, q.z - me.z); seen.add(sim.state.player.room); if (d < 0.12) break; const turn = sim.state.player.room === 'dining_room' ? HOUSE.rooms.dining_room.turn : 0, c = Math.cos(turn), s = Math.sin(turn), ux = (q.x - me.x) / d, uz = (q.z - me.z) / d, k = Math.min(1, 0.3 + d); sim.act({ type: 'move', dx: (ux * c - uz * s) * k, dz: (ux * s + uz * c) * k }); sim.tick(1 / 30); if (!sim.state.player.room) assert.fail(`left at ${JSON.stringify(me)} for ${JSON.stringify(q)}`); assert.ok(Math.abs(here().y - me.y) < 0.25, 'no jolt'); } sim.act({ type: 'move', dx: 0, dz: 0 }); };
  to(toHouse('balcony', { x: 0.8, z: 0 })); assert.equal(sim.state.player.room, 'balcony'); assert.deepEqual([...seen].sort(), ['balcony', 'dining_room', 'hall']); assert.equal(sim.nearby().some((n) => n.type === 'pass' || n.type === 'exit'), false, 'no teleports, and no way out from up here');
  to(HOUSE.inside); assert.ok(sim.nearby().some((n) => n.type === 'exit')); for (let i = 0; i < 40 && sim.state.player.room; i++) { sim.act({ type: 'move', dx: 0, dz: 0.8 }); sim.tick(1 / 30); } assert.equal(sim.state.player.room, null, 'out in the street');
});

test('house: from the street only the front door is offered; the older rules keep their passages', () => {
  const sim = start(); sim.teleport('hill'); assert.deepEqual(sim.nearby().filter((n) => n.type === 'enter').map((n) => n.room), ['hall']); sim.act(sim.nearby().find((n) => n.type === 'enter')); assert.equal(sim.state.player.room, 'hall');
  const old = createSim({ seed: 1, config: PLAY }); old.teleport('hill'); assert.ok(!old.nearby().some((n) => n.room === 'hall')); assert.ok(old.nearby().some((n) => n.type === 'enter' && n.room === 'kitchen'));
});

test('house: the whole day runs on foot: the general dines upstairs and smokes on the balcony, nobody jumps and nobody is left standing in a doorway', () => {
  const sim = start(), last = new Map(), was = new Map(), stairs = new Set(); let jumps = 0, worst = '';
  for (let t = 0; t < 19.9 * 60; t += 0.1) {
    const s = sim.tick(0.1); for (const p of s.people) { if (!inHouse(p.room) || p.boarded) { last.delete(p.id); continue; } const h = p.at ? toHouse(p.room, p.at) : null, b = last.get(p.id); if (h && b) { const d = Math.hypot(h.x - b.x, h.z - b.z, h.y - b.y); if (d > 0.6) { jumps++; worst = `${p.id} ${d.toFixed(1)} m at ${s.clockMin.toFixed(2)} in ${p.room}`; } } if (h && h.y > 1 && h.y < 4) stairs.add(p.id); if (h) last.set(p.id, h); else last.delete(p.id);
      if (p.at && p.room === 'hall' && !p.freed) { const w = was.get(p.id); if (!w || Math.hypot(w.x - h.x, w.z - h.z, w.y - h.y) > 0.05) was.set(p.id, { ...h, t }); else if (t - w.t > 25) assert.fail(`${p.id} has stood in the hall since ${(w.t / 60).toFixed(1)}`); } else was.delete(p.id); }
    const g = s.people.find((p) => p.id === 'general'); if (Math.abs(s.clockMin - 13) < 0.001) assert.equal(g.room, 'dining_room'); if (Math.abs(s.clockMin - 17) < 0.001) assert.equal(g.room, 'balcony');
  }
  assert.equal(jumps, 0, `${jumps} jumps, last ${worst}`); for (const id of ['general', 'colonel', 'major', 'bodyguard_1', 'bodyguard_2', 'waiter_1', 'waiter_2']) assert.ok(stairs.has(id), `${id} used the stairs: ${[...stairs]}`);
  assert.ok(sim.state.people.filter((p) => p.boarded).length >= 3, 'and they leave in the truck');
});

test('house: the hall is drawn as it is walked: the light was baked for it, the stairs stand where you climb, and the rooms meet at their doors', async () => {
  const { readFileSync } = await import('node:fs'), { hallPrint } = await import('../scripts/bake_rooms.mjs'), { buildRooms } = await import('../src/render/rooms.js'), { buildHall, placeHouse, houseScene, HOUSE_VIEW } = await import('../src/render/house_view.js');
  const made = JSON.parse(readFileSync(new URL('../data/light/made.json', import.meta.url), 'utf8')); for (const k of Object.keys(HOUSE_VIEW.parts)) assert.equal(made[k], hallPrint(), 'the hall changed since its light was baked: node scripts/bake_rooms.mjs ../3d_engine hall_low hall_up');
  const R = buildRooms(undefined, { hall: buildHall }), house = placeHouse(R, { x: 70, z: 110, heading: 0.7 }, 0.2), hall = R.groups.hall; let tris = 0; hall.traverse((o) => { if (o.isMesh) tris += (o.geometry.index?.count ?? o.geometry.attributes.position.count) / 3; }); assert.ok(tris < 40_000, `${tris} triangles`);
  const tread = hall.getObjectByName('piece_tread'); tread.geometry.computeBoundingBox(); const b = tread.geometry.boundingBox, S = HOUSE.stairs, P = houseFloors().stairs, at = HOUSE_VIEW.parts.hall_low.at; assert.ok(Math.abs(b.min.z + at.z - S.z) < 0.1 && Math.abs(b.max.z + at.z - (S.z + P.depth)) < 0.1);
  const door = R.toWorld('dining', { x: 0, z: ROOMS_D.dining / 2 }), same = R.toWorld('hall', { x: HOUSE.doors.dining.x, z: HOUSE.doors.dining.z }); assert.ok(Math.hypot(door.x - same.x, door.z - same.z) < 0.05, 'the dining room door is the landing\'s door'); assert.ok(Math.abs(R.frame('dining').y - house.y - HOUSE.upper) < 1e-9);
  const s = { player: { room: 'hall', at: { x: -5, z: -3, y: 5 }, heading: 0 }, people: [{ id: 'g', role: 'target', outfit: 'general', room: 'dining_room', alive: true, conscious: true }, { id: 'c', role: 'staff', outfit: 'chef', room: 'kitchen', alive: true, conscious: true }, { id: 'w', role: 'staff', room: 'hall', at: { x: 0, z: -2, y: 0 }, heading: 0, alive: true, conscious: true }] }, sc = houseScene(s, R, house); assert.deepEqual(sc.people.map((p) => p.id).sort(), ['g', 'w'], 'upstairs you see the dining room and the hall below, not the kitchen'); assert.ok(sc.people.find((p) => p.id === 'g').y > 5 && sc.people.find((p) => p.id === 'w').y < 1);
});
const ROOMS_D = { dining: 7 };

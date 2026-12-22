// The four extra rooms: their people sit at their stations, each stands in a building of the town, someone in the right clothes may be there,
// and the general's quarters are reached from the dining room.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import TOWN from '../data/town.json' with { type: 'json' };
import DAY from '../data/day.json' with { type: 'json' };
import { createSim } from '../src/sim/index.js';
import { PLAY } from '../src/sim/config.js';
import { buildRooms, interiorOf } from '../src/render/rooms.js';
import { STAGE } from '../src/render/stage.js';

const NEW = ['telegraph_office', 'barracks', 'card_room', 'general_quarters'], rooms = buildRooms();

test('each room stands in a building of the town and lets someone in', () => { for (const r of NEW) { assert.equal(STAGE.roofKeys[interiorOf(r)], TOWN.rooms[r].place, r); assert.ok(TOWN.places.some((p) => p.key === TOWN.rooms[r].place)); assert.ok(TOWN.rooms[r].allowed.length); } });
test('their people sit or stand at their own stations, no two on one spot', () => {
  for (const [r, want] of [['telegraph_office', { telegraphist: 'operator' }], ['barracks', { off_duty_1: 'mess_a', off_duty_2: 'mess_b' }], ['card_room', { card_1: 'player_0', card_2: 'player_2', barman: 'barman' }]]) {
    const ppl = DAY.people.filter((p) => p.start === r).map((p) => ({ ...p, room: r, alive: true, conscious: true, anim: 'idle' })), key = interiorOf(r), out = rooms.seat(key, ppl), spots = rooms.rooms[key].spots; assert.equal(out.length, Object.keys(want).length, r);
    for (const p of out) { const s = spots.find((q) => q.name === want[p.id]), at = rooms.toWorld(key, s.seat ?? s); assert.ok(Math.hypot(p.x - at.x, p.z - at.z) < 0.05, `${p.id} at ${want[p.id]}`); }
  }
});
test("a private's uniform is safe in the barracks and not in the general's quarters", () => {
  const seen = (room, outfit) => { const sim = createSim({ seed: 1, config: PLAY }); sim.debug({ outfit }); sim.teleport({ x: 0, z: 0, room }); return sim.state.areas.find((a) => a.room === room || a.id === room || a.key === room); };
  const ok = (a) => a.ok ?? a.allowed ?? a.in; assert.equal(ok(seen('barracks', 'private')), true); assert.equal(ok(seen('general_quarters', 'private')), false);
});
test('dining room to quarters and back', () => {
  const sim = createSim({ seed: 1, config: PLAY }); sim.debug({ invisible: true }); const q = TOWN.passages.find((p) => p.to === 'general_quarters'); sim.teleport({ x: 0, z: 0, room: 'dining_room', inside: { x: q.at[0], z: q.at[1] } }); sim.act(sim.nearby().find((n) => n.type === 'pass')); assert.equal(sim.state.player.room, 'general_quarters'); sim.act(sim.nearby().find((n) => n.type === 'pass')); assert.equal(sim.state.player.room, 'dining_room');
});

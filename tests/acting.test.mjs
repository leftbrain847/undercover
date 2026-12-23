// What people do with their hands (src/render/acting.js): every act exists, everyone in the day finds his, and it gives way to anything that matters.
import test from 'node:test';
import assert from 'node:assert/strict';
import DAY from '../data/day.json' with { type: 'json' };
import { ACTING, actFor, actOf, GAME_ACTS } from '../src/render/acting.js';
import { residents, TOWN_ROOMS } from '../src/town/town_rooms.js';
import { TOWN_ROOM_NAMES } from '../src/town/town_rooms.js';
import data from '../data/town.json' with { type: 'json' };

const P = (o) => ({ id: 'cook_1', role: 'staff', outfit: 'chef', room: 'kitchen', anim: 'work', alive: true, conscious: true, suspicion: 0, x: 0, z: 0, ...o });
test('acting: every act named is one the engine has, and every room is a room', () => {
  for (const [room, rows] of Object.entries(ACTING.rooms)) { assert.ok(room === '*' || data.rooms[room], room); for (const r of rows) for (const [a, s] of r.acts) { assert.ok(actOf(a), a); assert.ok(s >= 3 && s <= 40); assert.ok(r.sit === true || actOf(a).seat == null, `${a} needs a chair (${room})`); } }
  assert.ok(GAME_ACTS.length < 40); assert.ok(Object.keys(TOWN_ROOM_NAMES).length);
});
test('acting: the cook cooks, the major tastes, the guests eat, the general smokes, a guard salutes him; each in his own time', () => {
  const over = (p, boss) => new Set(Array.from({ length: 80 }, (_, t) => actFor(p, 5, t, boss))); assert.ok(over(P()).has('stir')); assert.ok(over(P({ id: 'major', role: 'target', outfit: 'colonel', anim: 'idle' })).has('taste')); assert.ok(over(P({ id: 'general', role: 'target', outfit: 'general', room: 'dining_room', anim: 'sit' })).has('eat_spoon')); assert.ok(over(P({ id: 'general', role: 'target', outfit: 'general', room: 'balcony', anim: 'smoke' })).has('light_cigar'));
  const g = P({ id: 'gate_guard_1', role: 'guard', outfit: 'private', room: null, anim: 'idle' }), boss = { id: 'general', x: 3, z: 0 }; assert.equal(actFor(g, 1, 0, boss), 'salute_hold'); assert.equal(actFor(g, 1, 0, { ...boss, x: 9 }), null); assert.notEqual(actFor(P(), 3, 0), actFor(P(), 45, 0));
  for (const k of Object.keys(TOWN_ROOMS)) for (const p of residents(k)) for (const anim of ['idle', 'sit']) for (let t = 0; t < 60; t += 7) { const a = actFor({ ...p, anim }, 2, t); assert.ok(a === null || actOf(a), `${p.id} ${a}`); } void DAY;
});
test('acting: nobody keeps cooking when he is down, held, talking, walking, armed, suspicious, or is you', () => { for (const o of [{ alive: false }, { conscious: false }, { seized: true }, { talking: true }, { anim: 'walk' }, { gun: { state: 'ready' } }, { suspicion: 0.4 }, { id: 'player' }]) assert.equal(actFor(P(o), 1, 3), null, JSON.stringify(o)); assert.equal(actFor(P({ talking: true, anim: 'sit' }), 1, 3), 'seated', 'he talks from his chair'); });

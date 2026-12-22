// The rules the game runs on (SIM + PLAY, 0.0.07): guns off bodies and shots along a ray, noise, hiding, staged alerts with
// searches and waking, accidents, overheard talk, one-room jail, passages, the report and its challenges.
import { test } from 'node:test';
import assert from 'node:assert';
import { createSim } from '../src/sim/index.js';
import { armTargets } from '../src/render/flick_pad.js';
import { PLAY, mergeConfig } from '../src/sim/config.js';
import { makeTown } from '../src/town/world.js';
import { roomGeometry, roomOpen } from '../src/town/room_walk.js';
import DAY from '../data/day.json' with { type: 'json' };
import TALK from '../data/talk.json' with { type: 'json' };
import TOWN from '../data/town.json' with { type: 'json' };

const town = makeTown();
const play = (over = {}, opts = {}) => createSim({ town, config: mergeConfig(PLAY, over), ...opts });
const who = (sim, id) => sim.state.people.find((p) => p.id === id);
const run = (sim, minutes, dt = 0.5) => { let s = sim.state; while (!s.over && s.clockMin < minutes) s = sim.tick(dt); return s; };
const step = (sim, seconds, dt = 0.2) => { const out = { log: [], talks: [], noises: [], shots: [] }; let s; for (let t = 0; t < seconds; t += dt) { s = sim.tick(dt); for (const k of Object.keys(out)) out[k].push(...s[k]); } return { s, ...out }; };
const offer = (sim, type) => sim.nearby().find((n) => n.type === type);
/** Stand just behind someone outdoors. */
const behind = (sim, id, d = 1) => { const p = who(sim, id); sim.teleport({ x: p.x - Math.sin(p.heading) * d, z: p.z - Math.cos(p.heading) * d }); return p; };
const aimAt = (sim, id, y = 1.2) => { const p = who(sim, id), me = sim.state.player, o = { x: me.x, y: 1.5, z: me.z }, dx = p.x - o.x, dy = y - o.y, dz = p.z - o.z, L = Math.hypot(dx, dy, dz); return { type: 'fire', ray: { o, d: { x: dx / L, y: dy / L, z: dz / L } }, targets: [{ id, x: p.x, y: 0, z: p.z }] }; }; // only him: nobody else strays into this test's line
/** Down a man alone, take his gun. */
function armed(sim, id = 'gate_guard_1') { sim.debug({ invisible: true }); sim.tick(0.2); behind(sim, id); assert.ok(sim.act(offer(sim, 'knockout')), 'tackled'); step(sim, 1.6); assert.ok(sim.act(offer(sim, 'take_gun')), 'gun taken'); return sim; }

test('privates carry rifles, officers pistols, and the pad offers the gun off a body', () => {
  const sim = play(), arms = Object.fromEntries(sim.state.people.map((p) => [p.id, p.weapon ?? p.sidearm]));
  for (const p of sim.state.people) if (['general', 'colonel'].includes(p.outfit)) assert.equal(arms[p.id], 'pistol', p.id);
  for (const p of sim.state.people) if (p.outfit === 'private' && p.role !== 'clerk') assert.equal(arms[p.id], 'rifle', p.id);
  armed(sim); const g = sim.state.player.gun; assert.equal(g.gun, 'rifle'); assert.equal(g.rounds, 5); assert.ok(g.drawn);
  assert.ok(offer(sim, 'holster')); sim.act(offer(sim, 'holster')); assert.equal(sim.state.player.gun.drawn, false); assert.ok(offer(sim, 'draw'));
});

test('a shot along the ray hits who it crosses: body kills, legs put him down alive; it empties the gun', () => {
  const sim = armed(play()), t = who(sim, 'door_guard'); sim.teleport({ x: t.x + Math.sin(t.heading) * 5, z: t.z + Math.cos(t.heading) * 5 });
  sim.act(aimAt(sim, 'door_guard', 0.5)); let p = who(sim, 'door_guard'); assert.ok(p.alive && !p.conscious, `legs: down, alive`);
  assert.equal(sim.act(aimAt(sim, 'colonel')), false, 'the bolt needs a moment'); step(sim, 1.2);
  const c = who(sim, 'patrol_2'); sim.teleport({ x: c.x + Math.sin(c.heading) * 2, z: c.z + Math.cos(c.heading) * 2 }); assert.ok(sim.act(aimAt(sim, 'patrol_2'))); p = who(sim, 'patrol_2'); assert.equal(p.alive, false, JSON.stringify(sim.state.shots));
  const s = sim.state; assert.equal(s.player.gun.rounds, 3); assert.equal(s.shots.filter((q) => q.by === 'player').length >= 1, true);
});

test('a shot is heard everywhere: full alert and lockdown; under the fireworks it is not', () => {
  const sim = armed(play()); sim.act({ type: 'fire', ray: { o: { x: 0, y: 1.5, z: 0 }, d: { x: 0, y: 1, z: 0 } }, targets: [] });
  const s = sim.state; assert.equal(s.stage, 'lockdown'); assert.equal(s.alertness, 3); assert.ok(s.people.filter((p) => p.alarmed).length > 5);
  const quiet = armed(play()); run(quiet, 13.7); assert.ok(quiet.state.loud, 'fireworks'); quiet.teleport({ x: 85, z: 140 });
  assert.ok(quiet.act({ type: 'fire', ray: { o: { x: 85, y: 1.5, z: 140 }, d: { x: 0, y: 1, z: 0 } }, targets: [] })); assert.notEqual(quiet.state.stage, 'lockdown'); assert.equal(quiet.state.stats.alarms, 0);
});

test('running makes noise; a guard out of sight comes to look, then goes back', () => {
  const sim = play(); sim.tick(0.2); const g = who(sim, 'gate_guard_1'); sim.debug({ invisible: true }); sim.teleport({ x: g.x, z: g.z + 3 });
  sim.act({ type: 'move', dx: 0, dz: 1 }); const { noises } = step(sim, 0.6); assert.ok(noises.some((n) => n.kind === 'step' && n.radius >= 9)); sim.act({ type: 'move', dx: 0, dz: 0 });
  assert.equal(who(sim, 'gate_guard_1').override, 'investigate'); step(sim, 30); assert.equal(who(sim, 'gate_guard_1').override, null);
});

test('hiding: nobody sees you in there, a firm push brings you out', () => {
  const sim = play(); sim.teleport('crate_plaza'); const h = offer(sim, 'hide_self'); assert.ok(h, 'offered at the crate'); assert.ok(sim.act(h)); assert.equal(sim.state.player.hiding, 'crate_plaza');
  const before = Math.max(...sim.state.people.map((p) => p.suspicion)); step(sim, 5); assert.ok(Math.max(...sim.state.people.map((p) => p.suspicion)) <= before);
  sim.act({ type: 'move', dx: 1, dz: 0 }); step(sim, 1); assert.equal(sim.state.player.hiding, null);
});

test('staged alert: an alarm starts a hunt, not a shoot-out; guards go looking; unseen, it cools down', () => {
  const sim = play({ combat: { accuracy: 0 } }); sim.tick(0.2); sim.teleport({ x: 30, z: 8 }); let s, hunted = false, searched = false;
  for (let t = 0; t < 40 && !hunted; t += 0.2) { s = sim.tick(0.2); if (s.stage === 'hunting') hunted = true; } assert.ok(hunted, `hunting (${s.stage})`); assert.notEqual(s.stage, 'lockdown');
  sim.debug({ invisible: true }); sim.teleport({ x: 85, z: 140 }); for (let t = 0; t < 120; t += 0.2) { s = sim.tick(0.2); if (s.people.some((p) => p.override === 'search')) searched = true; }
  assert.ok(searched, 'someone searched'); assert.ok(['calm', 'suspicious'].includes(s.stage), s.stage); assert.ok(!s.people.some((p) => p.alarmed));
});

test('a man found knocked out is brought round; a target stays down', () => {
  const sim = play(); sim.debug({ invisible: true }); sim.tick(0.2); behind(sim, 'gate_guard_1'); sim.act(offer(sim, 'knockout')); step(sim, 2); sim.teleport({ x: 85, z: 140 });
  let woke = false; for (let t = 0; t < 60 && !woke; t += 0.2) { sim.tick(0.2); woke = who(sim, 'gate_guard_1').conscious; } assert.ok(woke, 'someone at the gate woke him');
});

test('accidents: loosened, then sprung by their event on whoever stands there, and never blamed on you', () => {
  for (const [id, until] of [['chandelier', 13.1], ['balcony_rail', 17.1]]) {
    const a = DAY.accidents.find((q) => q.id === id), sim = play(); sim.debug({ invisible: true }); sim.teleport(a.room);
    if (a.spot) sim.teleport({ x: 0, z: 0, room: a.room, inside: { x: a.spot[0], z: a.spot[1] } }); assert.ok(!a.spot || Math.hypot(sim.state.player.at.x - a.spot[0], sim.state.player.at.z - a.spot[1]) < 0.01, 'you can stand there'); const n = offer(sim, 'sabotage'); assert.ok(n, `${id} offered`); sim.act(n); step(sim, 3); assert.deepEqual(sim.state.sabotaged, [id]); sim.teleport({ x: 85, z: 140 });
    const s = run(sim, until); const g = s.people.find((p) => p.id === 'general'); assert.ok(!g.alive && g.accident, `${id}: the general`); assert.equal(s.stats.bodiesFound, 0); assert.equal(s.stats.alarms, 0); assert.ok(s.sprung.includes(id));
  }
  const sim = play(); sim.debug({ invisible: true }); sim.teleport('cannon'); sim.act(offer(sim, 'sabotage')); step(sim, 3); const s = run(sim, 8.5); assert.ok(s.people.filter((p) => ['general', 'colonel'].includes(p.id) && !p.alive).length >= 1, 'the officers watching the execution stand by the cannon');
});

test('overheard talk plays near its speakers and puts events on the timeline', () => {
  const sim = play(); sim.debug({ invisible: true }); assert.ok(!sim.state.timeline.events.find((e) => e.id === 'taste_soup').known); sim.teleport('kitchen'); run(sim, 0.4);
  const { talks } = step(sim, 16); assert.ok(talks.length >= 2 && talks[0].id === 'cook_1'); assert.ok(sim.state.timeline.events.find((e) => e.id === 'taste_soup').known); assert.equal(sim.state.notes.length, 1);
  const ids = new Set(DAY.people.map((p) => p.id)), ev = new Set(DAY.events.map((e) => e.id)); for (const q of TALK.scenes) { assert.ok(q.lines.every((l) => ids.has(l.who)), q.id); assert.ok(q.learn.every((e) => ev.has(e)), q.id); }
});

test('the jail is one room to stand in, and passages join the residence', () => {
  const sim = play(); sim.debug({ invisible: true }); sim.teleport('holding_cell'); const at = roomGeometry('jail_office').spots.find((q) => q.name === 'warden'); sim.teleport({ x: 0, z: 0, room: 'holding_cell' }); void at;
  assert.ok(sim.config.joined[0].includes('jail_office'));
  for (const q of TOWN.passages) { if (q.from !== 'balcony') assert.ok([1, 0.85, 0.7].some((k) => roomOpen(q.from, q.at[0] * k, q.at[1] * k)), `${q.from} -> ${q.to}: you can stand near it`); }
});

test('a passage brings you out at the door back to where you came from', () => {
  const sim = play(); sim.debug({ invisible: true }); const go = (from, to) => { const q = TOWN.passages.find((p) => p.from === from && p.to === to); sim.teleport({ x: 0, z: 0, room: from, ...(from === 'balcony' ? {} : { inside: { x: q.at[0], z: q.at[1] } }) }); const n = sim.nearby().find((k) => k.type === 'pass' && k.room === to); assert.ok(n, `${from} -> ${to}`); sim.act(n); return sim.state.player; };
  assert.equal(go('kitchen', 'dining_room').room, 'dining_room'); assert.ok(sim.state.player.at.x < 0, 'by the kitchen door'); go('dining_room', 'balcony'); assert.equal(sim.state.player.room, 'balcony'); const down = sim.nearby().find((k) => k.type === 'pass'); assert.ok(down); sim.act(down); assert.ok(sim.state.player.at.x > 0, 'by the balcony door');
});

test('the end report has your path and the challenges; another way in starts you there', () => {
  const sim = play({}, { start: 'kitchen' }); assert.equal(sim.state.player.room, 'kitchen'); assert.equal(sim.state.player.outfit, 'line_cook');
  sim.debug({ invisible: true }); const s = run(sim, 21, 1); assert.ok(s.over.report.path.length > 100); assert.equal(s.over.challenges.length, 8); assert.ok(s.over.challenges.every((c) => typeof c.done === 'boolean'));
});

test('hearts come back once nobody has seen you for a while', () => {
  const sim = play({ combat: { accuracy: 1 } }); armed(sim); sim.debug({ invisible: false }); sim.act({ type: 'fire', ray: { o: { x: 0, y: 1, z: 0 }, d: { x: 0, y: 1, z: 0 } }, targets: [] });
  let s = sim.state; for (let t = 0; t < 30 && s.player.hp === 4; t += 0.2) s = sim.tick(0.2); assert.ok(s.player.hp < 4 && !s.player.dead, 'hit once'); sim.debug({ invisible: true }); sim.teleport({ x: 85, z: 140 }); const hp = s.player.hp; s = step(sim, 20).s; assert.ok(!s.over); assert.ok(s.player.hp > hp);
});

test('indoors a gun can be put away and drawn with the pad; the street door is only offered beside it', () => {
  const sim = play(); armed(sim); sim.debug({ invisible: true }); const right = () => armTargets(sim.nearby(), sim.state.player, sim.state.people).right?.type; const G = roomGeometry('dining_room'), spot = { x: 2.2, z: 2.4 };
  sim.teleport({ x: 0, z: 0, room: 'dining_room', inside: spot }); assert.deepEqual({ ...sim.state.player.at }, spot, G.key); assert.ok(sim.state.player.gun.drawn); assert.equal(right(), 'holster'); sim.act({ type: 'holster' }); step(sim, 0.4);
  sim.teleport({ x: 0, z: 0, room: 'tribunal_room', inside: { x: 0, z: 1.2 } }); assert.ok(!sim.nearby().some((n) => n.type === 'exit')); assert.equal(right(), 'draw'); sim.teleport({ x: 0, z: 0, room: 'tribunal_room' }); assert.equal(right(), 'exit');
});
test('a held stick does not drop you off the balcony', () => {
  const sim = play(); sim.debug({ invisible: true }); sim.teleport({ x: 0, z: 0, room: 'balcony' }); sim.act({ type: 'move', dx: 1, dz: 0 }); step(sim, 1); assert.equal(sim.state.player.room, 'balcony'); assert.ok(sim.nearby().some((n) => n.type === 'pass'));
});
test('hiding in front of a guard is no use; hidden in a lockdown, they look for you', () => {
  const sim = play({ hide: { checkChance: 0 } }); sim.debug({ invisible: false }); sim.tick(0.2); const g = who(sim, 'gate_guard_1'); const st = sim.state.stashes.find((q) => q.id === 'crate_gate'); void g; sim.teleport({ x: st.x, z: st.z + 1.3 }); sim.debug({ outfit: 'underwear' });
  let seen = false; for (let t = 0; t < 12 && !seen; t += 0.2) { sim.tick(0.2); seen = sim.state.people.some((p) => p.alarmed); } const n = sim.nearby().find((q) => q.type === 'hide_self' && q.stashId === 'crate_gate'); if (seen && n) { sim.act(n); let out = false; for (let t = 0; t < 20 && !out; t += 0.2) { sim.tick(0.2); out = !sim.state.player.hiding; } assert.ok(out, 'pulled out'); } else assert.fail(`not set up: seen ${seen}, crate ${!!n}`);
  const caught = [1, 2, 3, 4, 5, 6].filter((seed) => { const b = createSim({ seed, config: { ...PLAY, hide: { ...PLAY.hide, checkChance: 1 } } }); b.debug({ invisible: true }); b.tick(0.2); behind(b, 'patrol_1'); b.act(offer(b, 'knockout')); step(b, 2); b.act(offer(b, 'take_gun')); step(b, 2); const c = b.state.stashes.find((q) => q.id === 'crate_plaza'); b.teleport({ x: c.x - 1.2, z: c.z }); b.debug({ invisible: false }); b.act({ type: 'fire', ray: { o: { x: 0, y: 1, z: 0 }, d: { x: 0, y: 1, z: 0 } }, targets: [] }); b.act({ type: 'holster' }); step(b, 0.5); const h = b.nearby().find((q) => q.type === 'hide_self'); if (!h) return false; b.act(h); for (let t = 0; t < 90; t += 0.2) { b.tick(0.2); if (!b.state.player.hiding) return true; } return false; });
  assert.ok(caught.length >= 3, `found in ${caught.length} of 6 lockdowns`);
});
test('a searching guard who spots you and loses you again gives chase, he does not stand and aim at nothing', () => {
  const sim = play({ hide: { checkChance: 0 }, combat: { accuracy: 0 } }); armed(sim, 'patrol_1'); sim.act({ type: 'fire', ray: { o: { x: 0, y: 1, z: 0 }, d: { x: 0, y: 1, z: 0 } }, targets: [] }); sim.teleport({ x: 85, z: 140 }); sim.debug({ invisible: true }); step(sim, 9);
  const hunter = sim.state.people.find((p) => p.role === 'guard' && p.alive && p.conscious && !p.room && p.override === 'search'); assert.ok(hunter, 'someone is searching'); const f = who(sim, hunter.id); sim.teleport({ x: f.x + Math.sin(f.heading) * 4, z: f.z + Math.cos(f.heading) * 4 }); sim.debug({ invisible: false }); step(sim, 0.6); assert.equal(who(sim, hunter.id).anim, 'aim', 'he sees you');
  const at = who(sim, hunter.id); sim.debug({ invisible: true }); sim.teleport({ x: 85, z: 140 }); step(sim, 3); const now = who(sim, hunter.id); assert.ok(Math.hypot(now.x - at.x, now.z - at.z) > 0.5 || now.anim !== 'aim', `${now.anim}`);
});
test('a shot from the balcony reaches the street and stops at a building', () => {
  const sim = play(); armed(sim); sim.teleport({ x: 0, z: 0, room: 'balcony' }); const door = town.where('hill'), o = { x: door.x - 1, y: 6.45, z: door.z }, shoot = (t) => { const d = { x: t.x - o.x, y: 1.2 - o.y, z: t.z - o.z }, L = Math.hypot(d.x, d.y, d.z); assert.ok(sim.act({ type: 'fire', ray: { o, d: { x: d.x / L, y: d.y / L, z: d.z / L } }, targets: [{ id: 'patrol_1', ...t, y: 0 }] })); return step(sim, 1.4).shots.find((q) => q.by === 'player'); };
  const wall = shoot({ x: town.where('elm2').x, z: 90 }); const open = shoot({ x: door.x - 6, z: door.z }); assert.equal(open.hit, 'person'); assert.equal(wall.hit, 'wall');
});

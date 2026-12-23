#!/usr/bin/env node
// Plays the split build by script at phone size: in at every door in town, a walk about each room, up the general's stairs and through his rooms on foot, then a whole
// run (the general down, away over the wall). Fails on a page error, a room that will not open, a walk that goes nowhere or a run that does not end complete.
//   node scripts/build.mjs --split && node scripts/play_through.mjs [folder for the pictures]
// People cannot see the player while it runs: it checks that places work, not that the game is hard.
import { mkdirSync } from 'node:fs';
import { serve } from './measure.mjs';
import { frameOf, houseFloors, HOUSE, inHouse, toHouse } from '../src/town/house.js';
import { ROOMS } from '../src/render/rooms.js';
import { TOWN_ROOMS } from '../src/town/town_rooms.js';

const out = process.argv[2] ?? '/tmp/play', { chromium } = await import(process.env.PLAYWRIGHT ?? 'playwright'); mkdirSync(out, { recursive: true });
const s = await serve('dist/split'), b = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await (await b.newContext({ viewport: { width: 430, height: 860 }, isMobile: true, hasTouch: true })).newPage(), bad = [], seen = [];
p.on('pageerror', (e) => bad.push(`page error: ${e.message}`)); p.on('console', (m) => { if (m.type() === 'warning' && /failed|skipped/.test(m.text())) bad.push(m.text().slice(0, 200)); });
await p.goto(`${s.url}/#uat`); await p.waitForFunction(() => globalThis.undercoverDebug?.ready, null, { timeout: 120000 }); await p.evaluate(() => { undercoverDebug.sim.debug({ invisible: true }); });
const act = (a) => p.evaluate((q) => undercoverDebug.sim.act(q), a), me = () => p.evaluate(() => { const q = undercoverDebug.sim.state.player; return { x: q.x, z: q.z, room: q.room, at: q.at && { ...q.at }, busy: !!q.busy, dead: !!q.dead }; }), wait = (ms) => p.waitForTimeout(ms);
const settle = async () => { await wait(400); await p.waitForFunction(() => undercoverDebug.streaming.S.settled(), null, { timeout: 25000 }).catch(() => {}) /* drawn in software, detail can take longer than this to come */; await wait(300); }, shot = async (n) => { await settle(); await p.screenshot({ path: `${out}/${n}.png` }); seen.push(n); console.log(`  ${n}`); };
/** The stick, by the keyboard: the camera is turned so that "forward" is the way wanted. */
const face = (y) => p.evaluate((v) => undercoverDebug.controls.setYaw(v), y), spot = (q) => q.at ?? q;
/** Which way a camera turn takes him in the room he is in: found by trying, so nothing here knows how rooms are turned. */
async function compass() { for (const y of [0, 1.57, 3.14, 4.71]) { const a = spot(await me()); await face(y); await p.keyboard.down('KeyW'); await wait(500); await face(y); await wait(300); await p.keyboard.up('KeyW'); const q = spot(await me()), d = Math.hypot(q.x - a.x, q.z - a.z); if (d > 0.3) { const way = Math.atan2(q.x - a.x, q.z - a.z), off = Math.atan2(Math.sin(way - y), Math.cos(way - y)), turns = [0, Math.PI / 2, Math.PI, -Math.PI / 2]; return turns.find((t) => Math.abs(Math.atan2(Math.sin(off - t), Math.cos(off - t))) < 0.12) ?? off; } } return null; }
/** The same without trying, inside the general's house, once it is known for one of its rooms: along a wall a trial step slides off sideways and points the wrong way. */
let house = null; async function heading(room) { if (!inHouse(room)) return compass(); if (house == null) { const off = await compass(); if (off == null) return null; house = off + frameOf(room).turn; } return house - frameOf(room).turn; }
/** Walk until somewhere in the room's own frame is reached. */
async function walkTo(goal, name, most = 45000) {
  const t0 = Date.now(); let d = 1e9, off = null, room = null; while (Date.now() - t0 < most) { const q = await me(), to = goal(q); if (!to) break; if (q.room !== room) { await p.keyboard.up('KeyW'); room = q.room; off = await heading(room); if (off == null) { bad.push(`${name}: cannot move in ${room}`); return false; } continue; } const a = spot(q); d = Math.hypot(to.x - a.x, to.z - a.z); if (d < 0.4) break; await face(Math.atan2(to.x - a.x, to.z - a.z) - off); await p.keyboard.down('KeyW'); await wait(Math.min(120, d * 150)); }
  await p.keyboard.up('KeyW'); if (d >= 0.4) bad.push(`${name}: stuck ${d.toFixed(1)} m short`); return d < 0.4;
}

const simRooms = [...Object.entries(ROOMS.rooms).map(([k, r]) => [k, r.rooms[0]]), ...Object.entries(TOWN_ROOMS).map(([k, r]) => [k, r.rooms[0]])].filter(([k]) => !['dining', 'kitchen', 'quarters'].includes(k));
for (const [k, room] of process.argv.includes('--house') ? [] : simRooms) { // --house: only the general's house and the run
  await p.evaluate((r) => { const d = undercoverDebug; d.sim.act({ type: 'exit' }); const T = d.sim.town.room(r).door; d.sim.teleport({ x: T.x, z: T.z }); }, room); await wait(200);
  if (!await act({ type: 'enter', room })) { bad.push(`${k}: the door did not open`); continue; } await wait(400); const off = await compass(); if (off == null) bad.push(`${k}: cannot move inside`); const q = await me(); if (q.room !== room) { await p.evaluate((r) => undercoverDebug.sim.teleport({ x: 0, z: 0, room: r }), room); } await shot(k); if (!await act({ type: 'exit' })) bad.push(`${k}: no way out`); if ((await me()).room) bad.push(`${k}: still inside after leaving`);
}
// the general's house on foot: the street door, the kitchen, back, up the stairs, his table, his desk
await p.evaluate(() => { const d = undercoverDebug.sim, T = d.town.room('hall').door; d.teleport({ x: T.x, z: T.z }); }); if (!await act({ type: 'enter', room: 'hall' })) bad.push('the house did not open'); await shot('hall');
const F = houseFloors(), inRoom = (w) => (q) => { if (!q.room) return null; const t = HOUSE.rooms[q.room]?.turn ?? 0; const o = toHouse(q.room, { x: 0, z: 0 }), dx = w.x - o.x, dz = w.z - o.z, c = Math.cos(t), n = Math.sin(t); return { x: dx * c - dz * n, z: dx * n + dz * c }; }, mid = toHouse;
for (const [name, goal] of [['kitchen', mid('kitchen', { x: 1.6, z: 0.8 })], ['stairs', { x: -4.6, y: HOUSE.upper, z: -1.2 }], ['dining', mid('dining_room', { x: 2.6, z: 0.9 })], ['quarters', mid('general_quarters', { x: 1.2, z: 1.9 })]]) {
  const from = toHouse((await me()).room, (await me()).at), way = F.path(from, goal); if (!way) { bad.push(`${name}: no way there`); continue; } for (const w of way.slice(1)) if (!await walkTo(inRoom(w), `to the ${name}`)) break; await shot(name);
}
// a whole run: the general down on his balcony, and away
await p.evaluate(() => { const d = undercoverDebug.sim, S = d.town; void S; d.debug({ outfit: 'server' }); for (let i = 0; i < 20000 && d.state.clockMin < 17.2 && !d.state.over; i++) d.tick(0.5); d.teleport('balcony'); }); await wait(300);
if (!await act({ type: 'knockout', targetId: 'general' })) bad.push('the general was not on his balcony'); await wait(4000); await shot('balcony'); await act({ type: 'exit' }); await p.evaluate(() => undercoverDebug.sim.teleport('entry')); if (!await act({ type: 'exfil' })) bad.push('could not slip away'); await wait(1500); await p.screenshot({ path: `${out}/end.png` });
const over = await p.evaluate(() => undercoverDebug.sim.state.over?.result ?? null); if (over !== 'complete') bad.push(`the run ended "${over}"`);
console.log(`play-through: ${seen.length} places, run "${over}", worst streaming step ${await p.evaluate(() => Math.round(undercoverDebug.streaming.S.stats.worstJobMs))} ms (software drawing)`); for (const e of new Set(bad)) console.log(`  PROBLEM ${e}`);
await b.close(); s.close(); process.exit(bad.length ? 1 : 0);

// The town's other buildings, inside (src/town/town_rooms.js): every one can be entered, walked and hidden in, and the story's rooms are left alone.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, statSync } from 'node:fs';
import DATA from '../data/town.json' with { type: 'json' };
import OUTFITS from '../data/outfits.json' with { type: 'json' };
import { openTown, residents, TOWN_ROOMS, TOWN_ROOM_NAMES } from '../src/town/town_rooms.js';
import { makeTown } from '../src/town/world.js';
import { createSim } from '../src/sim/index.js';
import { gameConfig } from '../src/sim/config.js';
import { roomGeometry, roomPath, seats } from '../src/town/room_walk.js';
import { allRooms, buildRooms, ROOMS } from '../src/render/rooms.js';
import { fineArt, fineOf, fineSurfaces } from '../src/render/fine_rooms.js';
import { lightPrint } from '../scripts/bake_rooms.mjs';
import { FINE_BUDGET } from './fine_rooms.test.mjs';

const at = (p) => new URL(`../${p}`, import.meta.url), KIT = 'vendor/3d_engine/kits/street_1924/rooms/';
test('town rooms: each stands in a building with a door, has a name, a finish, a light baked for it as it is, and fits the room budget', () => {
  const made = JSON.parse(readFileSync(at('data/light/made.json'), 'utf8')), town = makeTown(); for (const [k, r] of Object.entries(TOWN_ROOMS)) {
    assert.ok(town.door(r.place), `${k}: ${r.place} has no door`); assert.ok(TOWN_ROOM_NAMES[r.rooms[0]], k); assert.ok(fineOf(k), k); assert.ok(!ROOMS.rooms[k], `${k} is not one of the story's`); assert.equal(lightPrint(k), made[k], `${k} changed since its light was baked: node scripts/bake_rooms.mjs ../3d_engine ${k}`);
    let kb = 0; for (const s of ['.webp', '_d.webp', '.json']) { const f = at(`data/light/${k}${s}`); assert.ok(existsSync(f)); kb += statSync(f).size / 1024; } assert.ok(kb < FINE_BUDGET.lightKB, `${k} light ${kb}`); let art = 0; for (const n of fineSurfaces(k)) for (const m of 'cnr') art += statSync(at(`${KIT}assets/${n}_${m}.webp`)).size / 1024; for (const n of fineArt(k)) art += statSync(at(`${KIT}art/${n.slice(4)}.webp`)).size / 1024; assert.ok(art < FINE_BUDGET.roomKB, `${k} ${art}`);
  }
});
test('town rooms: the sim lets you in, in any clothes, you can walk from the door to everyone there, and out again', () => {
  const town = makeTown(openTown(DATA, OUTFITS)), sim = createSim({ seed: 4, town, config: gameConfig() }); for (const [k, r] of Object.entries(TOWN_ROOMS)) {
    const room = r.rooms[0]; assert.ok(sim.state.areas.find((a) => a.room === room)?.ok, k); const g = roomGeometry(room); assert.ok(g, k); const people = residents(k); assert.ok(people.length, k); const spots = seats(room, people); assert.equal(spots.size, people.length); for (const [id, s] of spots) if (!people.find((p) => p.id === id).y) { const near = g.spots.filter((q) => Math.hypot(q.x - s.x, q.z - s.z) < 1.1); assert.ok(near.some((q) => roomPath(room, g.walk.door.inside, q)), `${id} can't be reached`); }
    sim.teleport({ x: 0, z: 0, room }); assert.equal(sim.state.player.room, room); sim.act({ type: 'exit' }); assert.equal(sim.state.player.room, null, k);
  }
});
test('town rooms: every home has a wardrobe to hide in; the day is played on the same town as before', () => {
  const open = openTown(DATA, OUTFITS); for (const r of Object.values(TOWN_ROOMS).filter((q) => q.kind === 'home')) { assert.equal(open.stashes[`wardrobe_${r.place}`].room, r.rooms[0]); assert.ok(roomGeometry(r.rooms[0]).spots.some((s) => s.verb === 'hide'), r.place); }
  for (const k of Object.keys(DATA.rooms)) assert.deepEqual(open.rooms[k], DATA.rooms[k]); assert.ok(!DATA.rooms.bank_room); assert.deepEqual(buildRooms().keys, Object.keys(ROOMS.rooms)); assert.equal(Object.keys(allRooms()).length, 8 + Object.keys(TOWN_ROOMS).length);
});

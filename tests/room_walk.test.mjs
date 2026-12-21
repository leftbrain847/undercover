// Walking inside a room: the sim keeps your spot on the engine's interior walk grid; walls and furniture stop you, you leave by
// the door gap (or the exit button), and people stand at their stations. (#7)
import { test } from 'node:test';
import assert from 'node:assert';
import { createSim } from '../src/sim/index.js';
import { roomGeometry, seats } from '../src/town/room_walk.js';

const ghost = (config = {}) => createSim({ seed: 1, config: { debug: { invisiblePlayer: true }, ...config } });
const walk = (sim, dx, dz, secs) => { sim.act({ type: 'move', dx, dz }); let s; for (let i = 0; i < secs * 10; i++) s = sim.tick(0.1); sim.act({ type: 'move', dx: 0, dz: 0 }); return s ?? sim.state; };
const tribunal = (config) => { const sim = ghost(config); sim.teleport('tribunal_room'); return sim; };

test('entering puts you just inside the door, in the room frame', () => {
  const sim = tribunal(), g = roomGeometry('tribunal_room'), s = sim.state;
  assert.equal(s.player.room, 'tribunal_room');
  assert.deepEqual(s.player.at, g.walk.door.inside);
});

test('the stick walks you round the room and the back wall stops you', () => {
  const sim = tribunal(), g = roomGeometry('tribunal_room');
  let s = walk(sim, 0, -1, 1.5); assert.ok(s.player.at.z < g.walk.door.inside.z - 1, 'you moved into the room');
  assert.equal(s.player.room, 'tribunal_room', 'still inside');
  s = walk(sim, 0, -1, 12);
  assert.ok(s.player.at.z >= g.walk.floor.minZ, `stopped by the back wall (z ${s.player.at.z.toFixed(2)})`);
  const x = s.player.at.x; s = walk(sim, 0, -1, 2); assert.equal(s.player.at.z, s.player.at.z); assert.ok(Math.abs(s.player.at.x - x) < 1e-9, 'pushing into a wall does not slide you sideways');
  s = walk(sim, -1, 0, 12); assert.ok(s.player.at.x >= g.walk.floor.minX, 'the side wall stops you too');
});

test('furniture stops you: no spot you reach is on a solid', () => {
  const sim = tribunal(), g = roomGeometry('tribunal_room');
  for (const [dx, dz] of [[0, -1], [1, -1], [-1, -1], [1, 0], [-1, 0], [1, -0.4], [-1, -0.4]]) {
    const p = walk(sim, dx, dz, 8).player.at;
    for (const f of g.walk.solids) assert.ok(!(p.x > f.minX && p.x < f.maxX && p.z > f.minZ && p.z < f.maxZ), `${f.kind} at ${p.x.toFixed(2)},${p.z.toFixed(2)}`);
  }
});

test('walking out through the door gap leaves the room; so does the exit button', () => {
  const sim = tribunal(); let s = walk(sim, 0, 1, 3);
  assert.equal(s.player.room, null, 'out through the gap'); assert.equal(s.player.at, null);
  const again = tribunal(); assert.ok(again.nearby().some((n) => n.type === 'exit'));
  assert.ok(again.act({ type: 'exit' })); assert.equal(again.state.player.room, null);
  // off to the side of the gap you stay in
  const side = tribunal(); const g = roomGeometry('tribunal_room'); walk(side, 1, 0, 3);
  const s2 = walk(side, 0, 1, 3); assert.equal(s2.player.room, 'tribunal_room', `a wall, not the gap (z ${s2.player.at.z.toFixed(2)}, gap ${g.walk.door.gap.minX.toFixed(1)}..${g.walk.door.gap.maxX.toFixed(1)})`);
});

test('people stand at their stations: the general at the judge\'s spot, everyone on open floor, each on their own spot', () => {
  const sim = ghost(); let s = sim.state; while (s.people.filter((p) => p.room === 'tribunal_room').length < 3 && s.clockMin < 5) s = sim.tick(0.5);
  const at = seats('tribunal_room', s.people), g = roomGeometry('tribunal_room');
  const inRoom = s.people.filter((p) => p.room === 'tribunal_room'); assert.ok(inRoom.length >= 3);
  const judge = g.spots.find((q) => q.name === 'judge');
  assert.ok(Math.hypot(at.get('general').x - judge.x, at.get('general').z - judge.z) < 1.5, 'the general is by the judge\'s spot');
  const pts = inRoom.map((p) => at.get(p.id)); assert.ok(pts.every(Boolean));
  for (let i = 0; i < pts.length; i++) for (let j = i + 1; j < pts.length; j++) assert.ok(Math.hypot(pts[i].x - pts[j].x, pts[i].z - pts[j].z) > 0.2, 'two people on one spot');
});

test('with roomReach set, you can only act on people near you; by default the whole room is in reach', () => {
  const find = (sim) => { let s = sim.state; while (s.people.filter((p) => p.room === 'tribunal_room').length < 3 && s.clockMin < 5) s = sim.tick(0.5); return s; };
  const open = ghost(); find(open); open.teleport('tribunal_room');
  const everyone = open.nearby().filter((n) => n.type === 'knockout').length;
  const tight = ghost({ rooms: { roomReach: 1.2 } }); find(tight); tight.teleport('tribunal_room');
  const near = tight.nearby().filter((n) => n.type === 'knockout').length;
  assert.ok(everyone >= 2); assert.ok(near < everyone, `${near} in reach of the door vs ${everyone} in the room`);
});

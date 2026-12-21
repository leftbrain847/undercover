// Climbing the terrace wall: a context action beside the wall that puts you on its far side after the engine's climb clip.
import { test } from 'node:test';
import assert from 'node:assert';
import { createSim } from '../src/sim/index.js';
import { makeTown } from '../src/town/world.js';
import { SIM } from '../src/sim/config.js';
import { wallMove } from '../vendor/3d_engine/moves.js';
import { scriptedActions } from '../src/render/uniform_map.js';

const town = makeTown(), R = town.retaining, mid = { x: (R.a.x + R.b.x) / 2, z: R.a.z };
const fresh = () => createSim({ seed: 1, town });

test('the terrace wall height has an engine move (the climb clip the render plays)', () => {
  assert.equal(wallMove(SIM.vault.wallHeight)?.kind, 'climb');
  assert.equal(R.height, SIM.vault.wallHeight, 'the config height is the wall\'s');
});

for (const side of [1, -1]) {
  test(`beside the wall on ${side > 0 ? 'the south' : 'the north'} side you can climb over, and land on the other side`, () => {
    const sim = fresh(); sim.teleport({ x: mid.x, z: mid.z + side * 1.0 });
    const act = sim.nearby().find((n) => n.type === 'vault'); assert.ok(act, 'offered');
    assert.ok(sim.act(act)); assert.equal(sim.state.player.busy.type, 'vault');
    const before = sim.state.player.z;
    sim.tick(SIM.actionSeconds.vault + 0.2);
    const p = sim.state.player;
    assert.ok(Math.sign(p.z - mid.z) === -side, 'on the far side');
    assert.ok(town.walkable(p.x, p.z) && Math.abs(p.z - before) < 3, 'on open ground, close by');
  });
}

test('not offered away from the wall, while carrying, or inside a room', () => {
  const far = fresh(); far.teleport({ x: mid.x, z: mid.z + 12 }); assert.ok(!far.nearby().some((n) => n.type === 'vault'));
  const end = fresh(); end.teleport({ x: R.b.x + 6, z: R.a.z + 1 }); assert.ok(!end.nearby().some((n) => n.type === 'vault'), 'past the wall\'s end');
  const room = fresh(); room.teleport('tribunal_room'); assert.ok(!room.nearby().some((n) => n.type === 'vault'));
});

test('the drawn player plays the wall\'s engine climb clip while it runs', () => {
  const m = scriptedActions({ id: 'player', busy: { type: 'vault', targetId: null } }, new Map());
  assert.equal(m.get('player').action, wallMove(SIM.vault.wallHeight).action);
});

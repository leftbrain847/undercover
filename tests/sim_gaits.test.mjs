// Walk, jog and sprint by stick push (queue item #19)
import { test } from 'node:test';
import assert from 'node:assert';
import { createSim } from '../src/sim/index.js';
import { makeTown } from '../src/town/world.js';

const town = makeTown();
const speedAt = (push, config = {}) => {
  const sim = createSim({ town, config: { debug: { invisiblePlayer: true }, ...config } });
  sim.teleport('execution_watch'); const a = sim.state.player;
  sim.act({ type: 'move', dx: 0, dz: push }); const s = sim.tick(1);
  return { v: Math.hypot(s.player.x - a.x, s.player.z - a.z), gait: s.player.gait };
};

test('a light push walks, a medium push jogs, a full push sprints', () => {
  const w = speedAt(0.3), j = speedAt(0.6), s = speedAt(1);
  assert.deepEqual([w.gait, j.gait, s.gait], ['walk', 'jog', 'sprint']);
  assert.ok(Math.abs(w.v - 1.4) < 0.05, `walk ${w.v}`);
  assert.ok(Math.abs(j.v - 3.2) < 0.05, `jog ${j.v}`);
  assert.ok(Math.abs(s.v - 5.5) < 0.05, `sprint ${s.v}`);
});

test('below the dead zone you stand still with no gait; the speeds come from config', () => {
  assert.deepEqual(speedAt(0.1), { v: 0, gait: null });
  assert.ok(Math.abs(speedAt(1, { gaits: [{ name: 'walk', upTo: 0.45, speed: 1.4 }, { name: 'jog', upTo: 0.8, speed: 3.2 }, { name: 'sprint', upTo: Infinity, speed: 7 }] }).v - 7) < 0.05);
});

test('dragging a body is always a slow haul, even with the stick all the way over', () => {
  const sim = createSim({ town, config: { debug: { invisiblePlayer: true } } });
  sim.teleport('kitchen');
  sim.act({ type: 'knockout', targetId: 'cook_1' }); sim.tick(1.4);
  assert.ok(sim.act({ type: 'drag', targetId: 'cook_1' }));
  sim.act({ type: 'exit' }); sim.teleport('execution_watch');
  const a = sim.state.player; sim.act({ type: 'move', dx: 0, dz: 1 }); const s = sim.tick(1);
  assert.equal(s.player.gait, 'walk');
  assert.ok(Math.hypot(s.player.x - a.x, s.player.z - a.z) <= 1.15);
});

test('sprinting where someone can see you adds a little suspicion; jogging does not', () => {
  const peak = (push) => {
    const sim = createSim({ town, config: { suspicion: { civilian: 0 } } }); // your clothes are not the problem here
    sim.debug({ outfit: 'private' }); // questioned by his betters up close, the same for both runs
    ;; sim.teleport('convoy_stop');
    sim.act({ type: 'move', dx: 1, dz: 0 }); sim.act({ type: 'move', dx: push, dz: 0 });
    let top = 0; for (let i = 0; i < 6; i++) { const s = sim.tick(0.2); top = Math.max(top, ...s.people.map((p) => p.suspicion)); }
    return top;
  };
  const jog = peak(0.6), sprint = peak(1);
  assert.ok(sprint > jog, `sprint ${sprint} vs jog ${jog}`);
});

test('a very light push crouch-walks at half the walking speed', () => {
  const c = speedAt(0.2), w = speedAt(0.3);
  assert.equal(c.gait, 'crouch'); assert.equal(w.gait, 'walk');
  assert.ok(Math.abs(c.v - 0.7) < 0.05, `crouch ${c.v}`);
  assert.ok(Math.abs(c.v - w.v / 2) < 0.05, 'half the walking speed');
});

test('crouching shortens how far you are noticed to 0.6x; walking at the same spot is seen', () => {
  const seenBy = (push) => {
    const sim = createSim({ town, config: { suspicion: { noticeAt: 30, decay: 0 } } }); // civilian clothes register at any range
    sim.teleport({ x: 30, z: 12.5 }); sim.act({ type: 'move', dx: 0, dz: push }); let s;
    for (let i = 0; i < 5; i++) s = sim.tick(0.2); // ~15 m in front of the gate guard, beyond 0.6 x 18 m = 10.8 m
    return s.people.find((p) => p.id === 'gate_guard_1').suspicion;
  };
  assert.ok(seenBy(0.3) > 0, 'walking: noticed from 15 m');
  assert.equal(seenBy(0.2), 0, 'crouching: not noticed from 15 m');
  const near = (() => { const sim = createSim({ town, config: { suspicion: { noticeAt: 30, decay: 0 } } }); sim.teleport({ x: 30, z: 5 }); sim.act({ type: 'move', dx: 0, dz: 0.2 }); let s; for (let i = 0; i < 5; i++) s = sim.tick(0.2); return s.people.find((p) => p.id === 'gate_guard_1').suspicion; })();
  assert.ok(near > 0, 'crouching: still noticed close up');
});

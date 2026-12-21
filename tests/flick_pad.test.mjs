import { test } from 'node:test';
import assert from 'node:assert';
import { armWords, fireWord, classifyFlick, armTargets, inFront, controlSpots, padLitAt, PAD, PAD_ARMS } from '../src/render/flick_pad.js';

const path = (dx, dy, ms) => [{ x: 0, y: 0, at: 0 }, { x: dx / 2, y: dy / 2, at: ms / 2 }, { x: dx, y: dy, at: ms }];

test('flicks: four ways, too short, too slow and diagonal are not flicks', () => {
  assert.equal(classifyFlick(path(0, -60, 150)), 'up');
  assert.equal(classifyFlick(path(0, 60, 150)), 'down');
  assert.equal(classifyFlick(path(-60, 5, 150)), 'left');
  assert.equal(classifyFlick(path(60, -5, 150)), 'right');
  assert.equal(classifyFlick(path(0, -10, 150)), null, 'a tap');
  assert.equal(classifyFlick(path(0, -60, PAD.gesture.flickMaxMs + 50)), null, 'a slow drag turns the camera');
  assert.equal(classifyFlick(path(50, -50, 150)), null, 'diagonal');
});

test('the pad has the four arms J asked for', () => {
  assert.deepEqual(Object.fromEntries(PAD_ARMS.map((a) => [a.arm, a.types[0]])), { up: 'knockout', down: 'hide_body', left: 'dress_comrade', right: 'free' }); assert.deepEqual(PAD_ARMS.find((a) => a.arm === 'left').types, ['dress_comrade', 'take_outfit']); assert.deepEqual(PAD_ARMS.find((a) => a.arm === 'down').types, ['hide_body', 'drop', 'use_item', 'pick_up', 'drag']);
});

test('target: the nearest valid person in front of the hero; nobody in front dims the arm', () => {
  const player = { x: 0, z: 0, heading: 0 }; // facing +z
  const people = [{ id: 'a', x: 0, z: 3 }, { id: 'b', x: 0, z: 1.5 }, { id: 'c', x: 0, z: -1 }];
  const nearby = [{ type: 'knockout', targetId: 'a' }, { type: 'knockout', targetId: 'b' }, { type: 'knockout', targetId: 'c' }, { type: 'exit', room: 'x' }];
  const t = armTargets(nearby, player, people);
  assert.equal(t.up.targetId, 'b'); assert.equal(t.right.type, 'exit'); assert.equal(t.left, null); assert.equal(t.down, null);
  assert.equal(armTargets([{ type: 'knockout', targetId: 'c' }], player, people).up, null, 'behind you');
  assert.ok(inFront(player, 1, 1) && !inFront(player, 0, -1));
});

test('down engages: picks up an item or drags a body; down again releases (hide at a stash, else drop)', () => {
  const t = armTargets([{ type: 'drag', targetId: 'a' }, { type: 'hide_body', stashId: 's' }], { x: 0, z: 0, heading: 0 }, [{ id: 'a', x: 0, z: 1 }]);
  assert.equal(t.down.type, 'hide_body');
  const me = { x: 0, z: 0, heading: 0 };
  assert.equal(armTargets([{ type: 'pick_up', itemId: 'bottle' }], me, []).down.itemId, 'bottle');
  assert.equal(armTargets([{ type: 'drag', targetId: 'a' }], me, [{ id: 'a', x: 0, z: 1 }]).down.type, 'drag');
  const carrying = armTargets([{ type: 'drop' }], me, []).down;
  assert.equal(carrying.type, 'drop'); assert.equal(fireWord(carrying, 'down'), 'Drop');
});

test('stick bottom right, pad bottom left in both orientations; a fired arm stays lit briefly', () => {
  for (const [w, h] of [[390, 844], [844, 390]]) { const s = controlSpots(w, h); assert.ok(s.stick.x > w / 2 && s.pad.x < w / 2 && s.stick.y > h / 2 && s.pad.y > h / 2); }
  assert.equal(padLitAt({ arm: 'up', at: 0 }, 100).arm, 'up'); assert.equal(padLitAt({ arm: 'up', at: 0 }, PAD.litMs + 1), null);
});

test('target: straight ahead beats a slightly nearer person off to the side (the kitchen case)', () => {
  const player = { x: 0, z: 2.3, heading: Math.PI };
  const people = [{ id: 'cook', x: 0.6, z: -1.6 }, { id: 'busboy', x: 2.6, z: 0.2 }];
  const t = armTargets([{ type: 'knockout', targetId: 'busboy' }, { type: 'knockout', targetId: 'cook' }], player, people);
  assert.equal(t.up.targetId, 'cook');
});

test('after a tackle lands and busy ends, ◀ takes the outfit and ▼ drags the body, even if the hero is drawn facing away', async () => {
  const { createSim } = await import('../src/sim/index.js');
  const sim = createSim({ seed: 1 }); let s = sim.tick(0.1);
  const g = s.people.find((p) => p.role === 'bodyguard' && !p.room);
  sim.debug({ invisible: true });
  sim.teleport({ x: g.x - Math.sin(g.heading), z: g.z - Math.cos(g.heading) }); // a metre behind him
  sim.act({ type: 'move', dx: Math.sin(g.heading) * 0.01, dz: Math.cos(g.heading) * 0.01 }); sim.tick(0.05); sim.act({ type: 'move', dx: 0, dz: 0 });
  const ko = sim.nearby().find((n) => n.type === 'knockout' && n.targetId === g.id);
  assert.ok(sim.act(ko), 'the tackle is accepted');
  const log = [];
  for (let i = 0; i < 40; i++) { s = sim.tick(0.25); log.push(...s.log.map((l) => l.text ?? l)); if (!s.player.busy) break; }
  assert.ok(log.some((t) => /You knock out/.test(t)), `the tackle lands: ${log.join(' / ')}`);
  assert.equal(s.player.busy, null);
  const nb = sim.nearby(), t = armTargets(nb, s.player, s.people);
  assert.equal(t.left?.type, 'take_outfit'); assert.equal(t.left.targetId, g.id);
  assert.equal(t.down?.type, 'drag'); assert.equal(t.down.targetId, g.id);
  // in a room the hero is drawn at a fixed spot facing elsewhere, and the body where its fall left it
  const where = new Map([['player', { x: s.player.x + 5, z: s.player.z, heading: s.player.heading + Math.PI }], [g.id, { x: g.x + 9, z: g.z - 9 }]]);
  const t2 = armTargets(nb, s.player, s.people, where);
  assert.equal(t2.left?.targetId, g.id, 'the downed body is still offered'); assert.equal(t2.down?.targetId, g.id);
});

test('while carrying a body, ◀ takes the outfit of another body nearby first', () => {
  const people = [{ id: 'a', x: 0, z: 0, conscious: false }, { id: 'b', x: 1.5, z: 0, conscious: false }];
  const me = { x: 0, z: 0, heading: Math.PI, carrying: 'a' };
  const nb = [{ type: 'take_outfit', targetId: 'a' }, { type: 'take_outfit', targetId: 'b' }];
  assert.equal(armTargets(nb, me, people).left.targetId, 'b');
  assert.equal(armTargets([nb[0]], me, people).left.targetId, 'a', 'the carried body when it is the only one');
});

test('each arm with an action shows the word for the entry it picked; arms with none show nothing', () => {
  const w = armWords({ up: { type: 'knockout', targetId: 'a' }, down: { type: 'hide_body', stashId: 's' }, left: { type: 'take_outfit', targetId: 'a' }, right: null });
  assert.deepEqual(w, { up: 'Tackle', down: 'Hide', left: 'Take outfit' });
  assert.deepEqual(armWords({ down: { type: 'drop' }, right: { type: 'enter' } }), { down: 'Drop', right: 'Go in' });
  assert.deepEqual(armWords({}), {});
});

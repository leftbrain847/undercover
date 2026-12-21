// Dress your comrade, and the perimeter entry/exit (queue item #14)
import { test } from 'node:test';
import assert from 'node:assert';
import { createSim } from '../src/sim/index.js';
import { makeTown } from '../src/town/world.js';
import { floodMetres } from '../src/sim/perimeter.js';

const town = makeTown();
const ghost = () => createSim({ town, config: { debug: { invisiblePlayer: true } } });
const runTo = (sim, min, step = 1) => { let s = sim.state; while (s.clockMin < min && !s.over) s = sim.tick(step); return s; };
const who = (s, id) => s.people.find((p) => p.id === id);
const finish = (sim) => sim.tick(1.8);

/** Down both escorts on the march and free the comrade; returns the sim with him loose and the bodies beside him. */
function freed() {
  const sim = ghost(); let s = runTo(sim, 6.6);
  for (const id of ['escort_1', 'escort_2']) { s = sim.teleport(who(s, id)); sim.act({ type: 'knockout', targetId: id }); s = finish(sim); }
  sim.teleport(who(s, 'prisoner')); assert.ok(sim.act({ type: 'free', targetId: 'prisoner' })); finish(sim);
  return sim;
}
const beside = (sim, a, b) => { const s = sim.state, p = who(s, a), q = who(s, b); return sim.teleport({ x: (p.x + q.x) / 2, z: (p.z + q.z) / 2 }); };

test('the entry is on the perimeter wall, about equidistant by walking route from the jail and the truck stop', () => {
  const sim = ghost(), e = sim.state.entry, C = sim.config.perimeter;
  const W = town.data.wall, U = town.U, east = town.world.land.w * U - W.inset * U;
  const onWall = [Math.abs(e.x - east), Math.abs(e.z + W.inset * U), Math.abs(e.x + W.inset * U), Math.abs(e.z - (town.world.land.h * U - W.inset * U))].some((d) => d < C.inside + 0.5);
  assert.ok(onWall, `${e.x},${e.z} is by the wall`);
  const jail = town.room(C.fromJail).door, stop = town.where(C.fromTruck);
  const at = (x, z) => { const G = town.plan.grid; return Math.floor((z - G.z0) / G.g) * G.nx + Math.floor((x - G.x0) / G.g); };
  const dj = floodMetres(town.plan, jail)[at(e.x, e.z)], dt = floodMetres(town.plan, stop)[at(e.x, e.z)];
  assert.ok(Number.isFinite(dj) && Number.isFinite(dt));
  assert.ok(Math.abs(dj - dt) <= C.tolerance, `jail ${dj.toFixed(1)} m vs truck ${dt.toFixed(1)} m`);
  assert.deepEqual({ x: sim.state.player.x, z: sim.state.player.z }, { x: e.x, z: e.z }, 'you start there');
});

test('the freed comrade walks to the entry on his own, and you can exfil there', () => {
  const sim = freed(); let s = runTo(sim, 12);
  assert.equal(who(s, 'prisoner').escaped, true);
  const e = s.entry, d = Math.hypot(who(s, 'prisoner').x - e.x, who(s, 'prisoner').z - e.z);
  assert.ok(d < 1, `he ended ${d.toFixed(1)} m from the entry`);
});

test('◀ dresses your freed comrade from a downed body in reach; the body is left in underwear', () => {
  const sim = freed();
  beside(sim, 'prisoner', 'escort_2');
  const dress = sim.nearby().find((n) => n.type === 'dress_comrade');
  assert.ok(dress, 'dress offered');
  assert.equal(sim.nearby()[0].type, 'dress_comrade', 'listed first so the pad offers it before taking the outfit yourself');
  assert.ok(sim.act(dress));
  const s = finish(sim);
  assert.equal(who(s, 'prisoner').outfit, 'private');
  assert.equal(who(s, 'escort_2').outfit, 'underwear');
  assert.equal(s.player.outfit, 'hero', 'you are still in your own clothes');
  assert.ok(!sim.nearby().some((n) => n.type === 'dress_comrade' && n.targetId === 'escort_2'), 'nothing left to dress him from there');
});

test('no dressing while the comrade is still locked up', () => {
  const sim = ghost(); let s = runTo(sim, 6.6);
  sim.teleport(who(s, 'escort_1')); sim.act({ type: 'knockout', targetId: 'escort_1' }); finish(sim);
  s = sim.teleport({ x: who(sim.state, 'prisoner').x, z: who(sim.state, 'prisoner').z });
  assert.ok(!sim.nearby().some((n) => n.type === 'dress_comrade'), 'not freed yet');
});

test('seen in prisoner rags the comrade is a problem; in a private\'s uniform he is not', () => {
  const run = (dressed) => {
    const sim = freed();
    if (dressed) { beside(sim, 'prisoner', 'escort_2'); sim.act(sim.nearby().find((n) => n.type === 'dress_comrade')); finish(sim); }
    sim.teleport('entry'); sim.debug({ invisible: false }); // you are far away: only he can be the problem
    let peak = 0; for (let i = 0; i < 20; i++) { const s = sim.tick(0.2); peak = Math.max(peak, ...s.people.filter((p) => p.role !== 'prisoner' && p.id !== 'jailer').map((p) => p.suspicion)); }
    return peak;
  };
  const rags = run(false), uniform = run(true);
  assert.ok(rags > 0, 'guards who see him in rags get suspicious');
  assert.ok(uniform < rags, `uniform ${uniform} vs rags ${rags}`);
});

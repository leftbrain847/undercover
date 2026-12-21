import { createSim } from '../src/sim/index.js';
import { makeTown } from '../src/town/world.js';
const town = makeTown();
const who = (s, id) => s.people.find((p) => p.id === id);
const beside = (sim, a, b) => { const s = sim.state, p = who(s, a), q = who(s, b); return sim.teleport({ x: (p.x + q.x) / 2, z: (p.z + q.z) / 2 }); };
for (const dressed of [false, true]) {
  const sim = createSim({ town, config: { debug: { invisiblePlayer: true } } });
  let s = sim.state; while (s.clockMin < 6.6) s = sim.tick(1);
  for (const id of ['escort_1', 'escort_2']) { s = sim.teleport(who(s, id)); sim.act({ type: 'knockout', targetId: id }); s = sim.tick(1.8); }
  sim.teleport(who(s, 'prisoner')); sim.act({ type: 'free', targetId: 'prisoner' }); sim.tick(1.8);
  if (dressed) { beside(sim, 'prisoner', 'escort_2'); sim.act(sim.nearby().find((n) => n.type === 'dress_comrade')); sim.tick(1.8); }
  sim.teleport('entry'); sim.debug({ invisible: false });
  sim.debug({ invisible: true }); let k = 0; for (; k < 600; k++) { s = sim.tick(0.2); const c = who(s, 'prisoner'); if (s.people.some((g) => g.role === 'guard' && Math.hypot(g.x - c.x, g.z - c.z) < 10)) break; } console.log('met after', k * 0.2, 's'); sim.debug({ invisible: false });
  let peak = 0, at = -1; for (let i = 0; i < 20; i++) { s = sim.tick(0.2); const m = Math.max(0, ...s.people.filter((p) => p.role !== 'prisoner' && p.id !== 'jailer').map((p) => p.suspicion)); if (m > peak) { peak = m; if (at < 0) at = i; } }
  console.log(dressed ? 'uniform' : 'rags', peak, 'first at tick', at, 'prisoner', JSON.stringify([who(s,'prisoner').x|0, who(s,'prisoner').z|0, who(s,'prisoner').escaped]));
}

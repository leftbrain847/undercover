import { createSim } from '../src/sim/index.js';
import { makeTown } from '../src/town/world.js';
const town = makeTown();
const who = (s, id) => s.people.find((p) => p.id === id);
const beside = (sim, a, b) => { const s = sim.state, p = who(s, a), q = who(s, b); return sim.teleport({ x: (p.x + q.x) / 2, z: (p.z + q.z) / 2 }); };
function run(T, dressed) {
  const sim = createSim({ town, config: { debug: { invisiblePlayer: true } } });
  let s = sim.state; while (s.clockMin < T) s = sim.tick(1);
  for (const id of ['escort_1', 'escort_2']) { s = sim.teleport(who(s, id)); sim.act({ type: 'knockout', targetId: id }); s = sim.tick(1.8); }
  sim.teleport(who(s, 'prisoner')); if (!sim.act({ type: 'free', targetId: 'prisoner' })) return null; sim.tick(1.8);
  if (dressed) { beside(sim, 'prisoner', 'escort_2'); sim.act(sim.nearby().find((n) => n.type === 'dress_comrade')); sim.tick(1.8); }
  sim.teleport('entry'); sim.debug({ invisible: false });
  let peak = 0; for (let i = 0; i < 20; i++) { s = sim.tick(0.2); peak = Math.max(peak, ...s.people.filter((p) => p.role !== 'prisoner' && p.id !== 'jailer').map((p) => p.suspicion)); }
  return peak;
}
for (let T = 6.0; T <= 9.0; T += 0.2) console.log(T.toFixed(1), run(T, false), run(T, true));

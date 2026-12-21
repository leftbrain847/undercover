import { createSim } from '../src/sim/index.js';
import { makeTown } from '../src/town/world.js';
const town = makeTown();
const sim = createSim({ town, config: { debug: { invisiblePlayer: true } } });
console.log('entry', JSON.stringify(sim.state.entry));
const who = (s, id) => s.people.find((p) => p.id === id);
let s = sim.state; while (s.clockMin < 6.6) s = sim.tick(1);
for (const id of ['escort_1', 'escort_2']) { s = sim.teleport(who(s, id)); sim.act({ type: 'knockout', targetId: id }); s = sim.tick(1.8); }
sim.teleport(who(s, 'prisoner')); console.log(sim.act({ type: 'free', targetId: 'prisoner' })); sim.tick(1.8);
sim.teleport('entry'); sim.debug({ invisible: false });
for (let i = 0; i < 20; i++) { s = sim.tick(0.2); if (i % 5 === 0) console.log(i, 'prisoner', JSON.stringify([who(s,'prisoner').x, who(s,'prisoner').z]), s.people.filter(p=>p.role==='guard').map(p=>`${p.id}:${p.x.toFixed(0)},${p.z.toFixed(0)}:${p.suspicion}`).join(' ')); }

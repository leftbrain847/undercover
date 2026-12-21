import { ensureEngine } from '../src/town/engine.js';
import { makeTown } from '../src/town/world.js';
ensureEngine(); const t=makeTown();
console.log(t.plan.places.length, t.plan.places.filter(p=>p.door).length, t.plan.doors.length, t.plan.doors[0]);
console.log(t.data.places.length, t.data.places.filter(p=>p.open).length, t.data.places[0]);
console.log(t.plan.places.map(p=>p.id+':'+(!!p.door)).join(' '));

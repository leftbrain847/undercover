import { createSim } from '../src/sim/index.js';
const sim=createSim({seed:1}); 
for(let i=0;i<4000;i++){ const s=sim.tick(0.25); const r=s.people.filter(p=>p.room==='tribunal_room'); if(r.length>2){console.log('t',s.clockMin,r.map(p=>p.id+':'+p.role).join(' '));break;} }

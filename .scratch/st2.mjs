import { createSim } from '../src/sim/index.js';
import { seats, roomGeometry } from '../src/town/room_walk.js';
const sim=createSim({seed:1,config:{debug:{invisiblePlayer:true}}}); let s=sim.state; while(s.people.filter(p=>p.room==='tribunal_room').length<3&&s.clockMin<5)s=sim.tick(0.5);
const at=seats('tribunal_room',s.people); console.log([...at], roomGeometry('tribunal_room').spots.filter(q=>q.name==='judge'));

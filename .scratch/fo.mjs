import { createSim } from '../src/sim/index.js';
const sim=createSim({seed:1}); let s=sim.state; for(let i=0;i<3000&&!s.focus;i++) s=sim.tick(1); console.log(s.clockMin, s.focus);

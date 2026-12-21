import { createSim } from '../src/sim/index.js';
import { makeTown } from '../src/town/world.js';
const t=makeTown(); const s=createSim({seed:1,town:t}); console.log(s.state.entry, t.perimeter);

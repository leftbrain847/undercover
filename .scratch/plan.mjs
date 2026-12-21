import fs from 'node:fs';
import { useKit, clearContent } from '../vendor/3d_engine/index.js';
import { kit1924 } from '../vendor/3d_engine/kits/1924/index.js';
import { planTown } from '../vendor/3d_engine/town_plan.js';
import { townWalkGrid, townFindPath } from '../vendor/3d_engine/town_walk.js';
clearContent(); useKit(kit1924);
const spec = JSON.parse(fs.readFileSync('data/town_spec.json', 'utf8'));
const plan = planTown(spec);
console.log('issues', plan.issues.length); for (const i of plan.issues.slice(0, 30)) console.log(' -', i.path, i.message.slice(0, 200));
console.log('lots', plan.lots.length, 'doors', plan.doors.length, 'objs', plan.objects?.length);
const g = townWalkGrid(plan); console.log('grid', g.w, g.h, g.solids);
// ascii map at 2.5m
const rows = [];
for (let j = 0; j < g.h; j += 5) { let s = ''; for (let i = 0; i < g.w; i += 5) s += g.blocked[j * g.w + i] ? '#' : '.'; rows.push(s); }
console.log(rows.join('\n'));

import fs from 'node:fs';
import { ensureEngine } from '../src/town/engine.js';
import { makeTown } from '../src/town/world.js';
ensureEngine();
const data=JSON.parse(fs.readFileSync('data/town.json','utf8')), spec=JSON.parse(fs.readFileSync('data/town_spec.json','utf8'));
const t=makeTown(data,spec);
console.log(Object.keys(t.plan), t.plan.size, t.plan.footprints?.length, t.plan.walkable?.length, Object.keys(t.plan.lots[0]), t.plan.places[0]);
console.log(t.view.bounds, t.view.roads.length, t.view.footprints.length);

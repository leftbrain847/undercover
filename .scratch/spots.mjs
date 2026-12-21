import * as THREE from 'three';
import { useKit, clearContent, buildInterior } from '../vendor/3d_engine/index.js';
import { kit1924 } from '../vendor/3d_engine/kits/1924/index.js';
clearContent(); useKit(kit1924);
const R={tribunal:[12,9],jail_cell:[10,8],kitchen:[8,6],dining:[10,7],balcony:[6,4.5]};
for(const [k,[w,d]] of Object.entries(R)){ const r=buildInterior(k,{w,d,h:3.4},{},11);
 console.log(k,'door',JSON.stringify(r.door.inside),'spots',r.spots.map(s=>`${s.name}/${s.verb}@${s.x.toFixed(1)},${s.z.toFixed(1)}h${s.heading.toFixed(1)}`).join(' '));
 console.log('  furn',r.furniture.map(f=>f.kind).join(','), 'walk', Object.keys(r.walk), r.walk.grid && Object.keys(r.walk.grid)); }

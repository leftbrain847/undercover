import { ensureEngine } from '../src/town/engine.js';
import { makeTown } from '../src/town/world.js';
ensureEngine(); const t=makeTown(); const B=t.view.footprints.map(f=>f.rect);
const side=(x,z)=>B.some(b=>x>=b[0]&&x<=b[2]&&z>=b[1]&&z<=b[3]);
for(const r of t.view.roads){const az=r[3]-r[1]>r[2]-r[0];const cx=(r[0]+r[2])/2,cz=(r[1]+r[3])/2;
 for(const off of [8,9,10,11,12,14]){let n=0;for(let k=0.05;k<0.95;k+=0.01){const p=az?{x:cx,z:r[1]+(r[3]-r[1])*k}:{x:r[0]+(r[2]-r[0])*k,z:cz};if(az?side(p.x-off,p.z)&&side(p.x+off,p.z):side(p.x,p.z-off)&&side(p.x,p.z+off))n++;}
 if(n){console.log(r.map(v=>v.toFixed(1)).join(','),off,n);break;}}}

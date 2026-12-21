import { makeTown } from '../src/town/world.js';
const t = makeTown();
console.log(JSON.stringify(t.perimeter), JSON.stringify(t.retaining));
for (const k of Object.keys(t.data.spots).filter(k=>!k.startsWith('$'))) console.log(k, JSON.stringify(t.spot(k)));
for (const k of Object.keys(t.data.rooms).filter(k=>!k.startsWith('$'))) console.log(k, JSON.stringify(t.room(k).door));
for (const k of Object.keys(t.data.stashes).filter(k=>!k.startsWith('$'))) console.log(k, JSON.stringify(t.where(k)));
for (const [a,b] of [['convoy_stop','tribunal_room'],['holding_cell','tribunal_room'],['tribunal_room','execution_post'],['execution_watch','dining_room'],['dining_room','truck'],['player_start','tribunal_room'],['player_start','kitchen']]) { const r=t.route(a,b); console.log(a,b,r.pts.length,r.length.toFixed(1)); }

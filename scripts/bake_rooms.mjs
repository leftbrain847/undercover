#!/usr/bin/env node
// Bake each room's light (3D_engine tools/bake) into data/light/<room>.webp, _d.webp and .json. Run it when a room, its furniture or its lamps change:
//   node scripts/bake_rooms.mjs ../3d_engine [room ...]
// tests/fine_rooms.test.mjs fails when a room no longer matches what was baked (data/light/made.json holds a fingerprint of each).
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { roomShell } from '../vendor/3d_engine/room_shell.js';
import { makeRoom, ROOMS } from '../src/render/rooms.js';
import { FINE, fineLamps, fineSpec } from '../src/render/fine_rooms.js';

/** What a room's light depends on, in a few letters: its shell, its lamps and where its furniture stands. */
export function lightPrint(key) { const { room } = makeRoom(key), r = (v) => (typeof v === 'number' ? +v.toFixed(3) : v); return createHash('sha256').update(JSON.stringify([fineSpec(key, room), fineLamps(key, room), room.furniture.map((f) => [f.kind, f.box, f.top])], (_, v) => r(v))).digest('hex').slice(0, 12); }
/** What stands in the room, as meshes that cast shade. */
export const looseOf = (room) => room.group.children.filter((o) => o.isMesh && /^kit_/.test(o.name) && !/lamp|glass/.test(o.name));

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const [engine, ...only] = process.argv.slice(2), { bakeRoom } = await import(pathToFileURL(resolve(engine, 'tools/bake/bake.mjs')).href), file = 'data/light/made.json', made = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : {};
  for (const key of only.length ? only : Object.keys(FINE.rooms)) { const { room } = makeRoom(key), t = Date.now(); const r = await bakeRoom({ shell: roomShell(fineSpec(key, room)), loose: looseOf(room), lamps: fineLamps(key, room), file: `data/light/${key}` }); made[key] = lightPrint(key); console.log(key.padEnd(10), `${r.width}x${r.height}`, `${(r.bytes / 1024).toFixed(0)} KB`, `${((Date.now() - t) / 1000).toFixed(1)} s`, r.range.join(' ')); }
  writeFileSync(file, JSON.stringify(Object.fromEntries(Object.keys(ROOMS.rooms).filter((k) => made[k]).map((k) => [k, made[k]])), null, 1) + '\n');
}

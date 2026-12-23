import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeTown } from '../src/town/world.js';
import { carriageAt, createDrive, driveLine, OUTDOOR, outdoorSets, wayBlocked, yardList } from '../src/town/outdoor.js';
import { swapGroups } from '../src/render/outdoor.js';
import { bakedAssets } from '../src/render/baked.js';
import { TOWNSFOLK } from '../src/render/townsfolk.js';
import { TOWN_ROOMS } from '../src/town/town_rooms.js';
import { GAME_ACTS } from '../src/render/acting.js';
import { createSlide } from '../src/render/personal_space.js';

const town = makeTown(), D = OUTDOOR.drive;

test('the carriage keeps to open road all the way round: nothing solid within its width, and it turns no tighter than it can', () => {
  const line = driveLine(); assert.ok(line.length > 150); let prev = carriageAt(line, 0);
  for (let s = 0.5; s <= line.length; s += 0.5) {
    const q = carriageAt(line, s), r = [Math.cos(q.heading), -Math.sin(q.heading)]; assert.ok(Math.hypot(q.x - prev.x, q.z - prev.z) < 0.55, `no jump at ${s}`); assert.ok(Math.abs(q.steer) < 0.5, `steer ${q.steer.toFixed(2)} at ${s}`); prev = q;
    for (const f of [-0.8, 0, 1.6, 3, 5]) for (const side of [-0.85, 0, 0.85]) { const x = q.x + Math.sin(q.heading) * f + r[0] * side, z = q.z + Math.cos(q.heading) * f + r[1] * side; assert.ok(town.walkable(x, z), `(${x.toFixed(1)}, ${z.toFixed(1)}) at ${s} m is open`); }
  }
});

test('it stops for whoever is in its way, before it reaches them, and goes on when they have gone', () => {
  const d = createDrive(); for (let i = 0; i < 200; i++) d.step(0.05); const v = d.step(0.05).speed; assert.ok(v > D.slow - 0.01, `under way at ${v}`);
  const him = d.line.at(d.s + D.nose + D.look - 0.3), nose = () => d.line.at(d.s + D.nose - 0.3); let near = 99; for (let i = 0; i < 400; i++) { d.step(0.05, [him]); const n = nose(); near = Math.min(near, Math.hypot(n.x - him.x, n.z - him.z)); }
  assert.equal(d.step(0.05, [him]).speed, 0); assert.ok(near > 0.5, `stopped ${near.toFixed(2)} m short`);
  for (let i = 0; i < 100; i++) d.step(0.05, []); assert.ok(d.step(0.05).speed > 1.5, 'goes on');
  assert.equal(wayBlocked(d.line, 10, [{ x: 0, z: 0 }]), false);
});

test('you can\'t walk through it', () => {
  const d = createDrive(), q = d.step(0), slide = createSlide(), side = { x: Math.cos(q.heading), z: -Math.sin(q.heading) }, me = { x: q.x + side.x * 0.9, z: q.z + side.z * 0.9 };
  const mv = slide.move({ dx: -side.x, dz: -side.z }, me, q.body, 0.016); assert.ok(mv.dx * -side.x + mv.dz * -side.z < 0.35, 'the push into its side is taken out');
});

test('the yards stand on open ground, clear of each other and of every door, and are in the walk grid', () => {
  const Y = yardList(), at = (id) => town.objects.find((o) => o.id === id); assert.ok(Y.length >= 45);
  for (const q of Y) {
    const o = at(q.id); assert.ok(o, q.id); if (o.solid) assert.ok(!town.walkable(o.x, o.z), `${q.id} is walked round`);
    for (const d of town.plan.doors) assert.ok(Math.hypot(d.outside.x - town.off - o.x, d.outside.z - town.off - o.z) > 1.6, `${q.id} is clear of ${d.place}`);
    for (const f of town.plan.footprints) assert.ok(!(o.x + town.off > f.minX && o.x + town.off < f.maxX && o.z + town.off > f.minZ && o.z + town.off < f.maxZ), `${q.id} is not in a building`);
    for (const p of town.objects) if (p !== o && p.kind !== 'bushes') assert.ok(Math.hypot(p.x - o.x, p.z - o.z) > 0.6, `${q.id} and ${p.id}`);
  }
});

test('its files are listed to stream, its riders\' acts are loaded, and plain pieces that stand together change together', () => {
  for (const s of outdoorSets()) assert.ok(bakedAssets().includes(s), s); for (const r of OUTDOOR.riders) assert.ok(GAME_ACTS.some((a) => a.name === r.act), r.act);
  const G = swapGroups(town.objects); assert.equal(G.filter((g) => g.kind === 'sentry_box').length, 1, 'the two sentry boxes at the gate'); assert.equal(G.filter((g) => g.kind === 'st_bench').length, 4);
});

test('nobody in town is the twin of someone in the carriage', () => {
  const others = new Set([...TOWNSFOLK.cast, ...Object.values(TOWN_ROOMS).flatMap((r) => r.people.map((p) => p.person))]); for (const r of OUTDOOR.riders) assert.ok(!others.has(r.person), r.person); assert.equal(new Set(OUTDOOR.riders.map((r) => r.person)).size, OUTDOOR.riders.length);
});

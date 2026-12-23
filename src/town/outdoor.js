// What stands and drives about outdoors, as data: the carriage that goes round the streets, the parked farm carts, the horses in the stable yard, and the
// yards themselves (3D_engine kits/street_1924/base). Pure: no three.js. The solid pieces are town objects (objects.js), so people walk round them; the
// carriage is only ambience, like the walkers: it is not in the sim, it stops for anyone in its way, and you can't walk through it.
import { SETS } from '../../vendor/3d_engine/kits/street_1924/base/sets/index.js';
import { propItems, propSetObjectKinds } from '../../vendor/3d_engine/prop_sets.js';

const N = Math.PI, W = Math.PI / 2;
export const OUTDOOR = {
  /** The drive: corners of the loop (game metres, on the roads), rounded by `turn` m. speed m/s; wheelbase and nose: m from the rear axle to the pivot and to the horse's nose. */
  drive: { loop: [[30.4, 32.2], [30.4, 111], [62.2, 111], [62.2, 32.2]], turn: 6, speed: 2.9, slow: 1.9, ease: 1.6, start: 150, wheelbase: 1.62, horse: 3.74, nose: 5.3, tail: 0.95,
    look: 4.2, wide: 1.35, /* stops when someone is this near ahead (m), within this of its line */ kind: 'victoria', coat: 'black' },
  body: [...[-0.6, -0.1, 0.4, 0.9, 1.4, 1.9].flatMap((f) => [[f, 0.4], [f, -0.4]]), ...[2.5, 3, 3.5, 4, 4.5, 5].map((f) => [f, 0])], // where it is solid to you: [m ahead of the rear axle, m to its left]
  /** Who is on it: seat number (the carriage's own list), what they do, and how much lower than the seat their feet are (acts_ride.js RIDE.seat). */
  riders: [{ id: 'coachman', person: 'clerk', seat: 0, act: 'drive_cart' }, { id: 'passenger', person: 'dandy', seat: 1, act: 'ride_along' }], sit: 0.44,
  carts: { kind: 'farm_cart', coats: ['dun', 'chestnut', 'grey'], shift: -1.0 }, // the parked carts (town objects st_cart); shift: m from the object's middle to the axle
  tethered: [{ x: 18.2, z: 121.4, heading: 2.2, coat: 'chestnut', tack: 'saddle' }, { x: 21.2, z: 125.6, heading: -2.5, coat: 'liver', tack: 'saddle' }],
  /** What takes the place of a plain prop, by its kind. */
  swap: { sentry_box: { item: 'sentry_box_fine' }, checkpoint_barrier: { item: 'checkpoint_gate', scale: [0.76, 1, 1] }, flagpole: { item: 'flagpole_fine' }, st_bench: { item: 'iron_bench' }, st_stove: { item: 'signal_brazier' } },
  /** The yards: [item, x, z, heading], game metres. near: m at which one is dressed. */
  near: 46,
  yards: {
    stable: [['hay_bale_stack', 17, 118.6, 0], ['water_trough', 20.2, 118.8, 0], ['hand_pump', 22.6, 119.2, 0], ['oat_barrel', 15.6, 121.6, W], ['feed_sacks', 15.4, 124.6, W], ['saddle_rack', 22.8, 122.4, -W], ['wheelbarrow', 17.6, 125.2, 0.6]],
    motor: [['tyre_stack', 15.8, 9.4, 0], ['fuel_drums', 18.8, 9.2, 0], ['engine_on_stand', 21.8, 9.6, 0.3], ['workbench', 15.2, 13, W], ['anvil', 18.6, 13.2, 0.4], ['grindstone', 21.2, 13.4, -0.5], ['cable_reel', 22.6, 17.2, 0.8], ['oil_cans', 17.2, 10.4, 0.5]],
    guns: [['field_cannon', 45.5, 5, N], ['ammo_crates', 48.6, 6.4, 0.2], ['machine_gun_post', 41.4, 2.6, N], ['signal_brazier', 50.4, 3.4, 0], ['field_telephone', 48.6, 4.9, 0.4], ['sandbag_wall_long', 41.4, 1.2, 0], ['sandbag_wall_long', 45.5, 1.6, 0], ['barbed_wire_coil', 48.2, 0.9, 0], ['barbed_wire_coil', 50.4, 0.9, 0]],
    cafe: [['cafe_table_set', 75, 38.6, 0.3], ['cafe_table_set', 75.2, 41.8, -0.4], ['planter_box', 73, 36.9, 0], ['planter_box', 77.2, 36.9, 0], ['cigar_bench', 72.6, 44.2, W]],
    corner: [['poster_column', 57, 37.6, 0], ['letter_box', 52.6, 37.2, N], ['shoeshine_stand', 55, 44.4, N], ['bicycle', 51, 42.6, W], ['street_clock', 57.4, 44, N]],
    market: [['market_stall', 82.6, 79.6, 0], ['fruit_crates', 85.6, 79.4, 0], ['chicken_coop', 88.2, 79.8, 0], ['water_jars', 82.6, 84, N], ['sacks_of_beans', 85.4, 84.2, N], ['clay_pottery', 88, 84, 0.2], ['handcart', 86.4, 87, W], ['flower_buckets', 81.4, 87, 0]],
    garden: [['garden_bench', 84, 60, 0], ['garden_bench', 88, 58.4, 0], ['stone_urn', 82, 58.4, 0], ['stone_urn', 86, 58.4, 0], ['stone_urn', 90, 58.4, 0], ['planter_box', 84, 63.6, N], ['planter_box', 88, 63.6, N]],
  },
};
const ITEMS = propItems(SETS), KINDS = propSetObjectKinds(SETS), kindOf = (item) => `yard_${item}`;

/** The yards' pieces as town object kinds ({ own, footprint, height, solid }) and as placed objects, for objects.js. Pure. */
export const yardKinds = (C = OUTDOOR) => Object.fromEntries([...new Set(Object.values(C.yards).flat().map((q) => q[0]))].map((n) => [kindOf(n), { own: true, ...KINDS[n] }]));
export const yardList = (C = OUTDOOR) => Object.entries(C.yards).flatMap(([yard, l]) => l.map(([item, x, z, heading], i) => ({ id: `${yard}_${i + 1}`, yard, item, kind: kindOf(item), at: [x, z], heading })));
/** The sets of files a list of items needs. Pure. */
export const setsOf = (items) => [...new Set(items.map((i) => ITEMS[i].set))].sort();
export const outdoorSets = (C = OUTDOOR) => [...new Set([...setsOf(yardList(C).map((q) => q.item)), ...setsOf(Object.values(C.swap).map((s) => s.item)), ITEMS[C.drive.kind].set])].sort();

/** The drive's line: { length, at(s) -> { x, z } } along the loop with its corners rounded. Pure. */
export function driveLine(C = OUTDOOR.drive) {
  const P = C.loop, n = P.length, seg = [], u = (a, b) => { const d = Math.hypot(b[0] - a[0], b[1] - a[1]); return [(b[0] - a[0]) / d, (b[1] - a[1]) / d, d]; };
  for (let i = 0; i < n; i++) {
    const a = P[i], b = P[(i + 1) % n], c = P[(i + 2) % n], [ux, uz, d] = u(a, b), [vx, vz] = u(b, c), r = C.turn;
    seg.push({ len: d - 2 * r, f: (t) => ({ x: a[0] + ux * (r + t), z: a[1] + uz * (r + t) }) });
    seg.push({ len: (r * Math.PI) / 2, f: (t) => { const k = t / r, s = Math.sin(k) * r, q = (1 - Math.cos(k)) * r; return { x: b[0] - ux * r + ux * s + vx * q, z: b[1] - uz * r + uz * s + vz * q }; }, bend: true });
  }
  const length = seg.reduce((a, q) => a + q.len, 0), find = (s) => { let t = ((s % length) + length) % length; for (const q of seg) { if (t < q.len) return [q, t]; t -= q.len; } return [seg[0], 0]; };
  return { length, at: (s) => { const [q, t] = find(s); return q.f(t); }, bend: (s) => !!find(s)[0].bend };
}

/** The carriage at s metres along its line: the rear axle { x, z, heading }, and how far the fore-carriage is turned (rad, + left). Pure. */
export function carriageAt(line, s, C = OUTDOOR.drive) {
  const a = line.at(s), b = line.at(s + C.wheelbase), h = line.at(s + C.horse), heading = Math.atan2(b.x - a.x, b.z - a.z); let steer = Math.atan2(h.x - b.x, h.z - b.z) - heading; steer = Math.atan2(Math.sin(steer), Math.cos(steer)); return { x: a.x, z: a.z, heading, steer };
}

/** Is anyone in front of it? people: [{ x, z }]. Looks along the line itself, so round the corner too. Pure. */
export function wayBlocked(line, s, people, C = OUTDOOR.drive) {
  for (let d = C.horse - 0.4; d <= C.nose + C.look; d += 0.8) { const q = line.at(s + d); for (const p of people) if (Math.hypot(p.x - q.x, p.z - q.z) < C.wide) return true; } return false;
}

/** The drive as it goes: step(dt, people) -> the carriage's place, its speed, and its body as things you can't walk through. */
export function createDrive(C = OUTDOOR) {
  const D = C.drive, line = driveLine(D); let s = D.start, v = 0;
  return { line, get s() { return s; }, set s(q) { s = q; },
    step(dt, people = []) {
      const want = wayBlocked(line, s, people, D) ? 0 : line.bend(s + D.wheelbase) || line.bend(s + D.nose) ? D.slow : D.speed, most = (want < v ? 3 * D.ease : D.ease) * dt; v += Math.max(-most, Math.min(most, want - v)); s = (s + v * dt) % line.length;
      const q = carriageAt(line, s, D); return { ...q, speed: v, body: C.body.map(([f, l]) => ({ id: 'carriage', x: q.x + Math.sin(q.heading) * f + Math.cos(q.heading) * l, z: q.z + Math.cos(q.heading) * f - Math.sin(q.heading) * l, alive: true, conscious: true })) };
    } };
}

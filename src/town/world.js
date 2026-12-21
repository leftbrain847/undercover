// The town as data: turns data/town.json into the `world` shape town_plan.js expects, builds the plan once,
// and answers "where is this named spot / room / place" in metres. Pure (no three.js, no DOM), so it runs in node.
import TOWN_DATA from '../../data/town.json' with { type: 'json' };
import { makePlan, placeOf, nearestWalkable, findPath, pathLength, blockRect } from './town_plan.js';
import { townObjects, solidRect, OBJECTS } from './objects.js';

/** Block sight (not just walking) across a rect, as blockRect does for walking. */
function blockSight(plan, r) {
  const G = plan.grid, m = plan.C.clearance + G.g / 2;
  for (let j = 0; j < G.nz; j++) for (let i = 0; i < G.nx; i++) { const x = G.x0 + (i + 0.5) * G.g, z = G.z0 + (j + 0.5) * G.g; if (x > r[0] - m && x < r[2] + m && z > r[1] - m && z < r[3] + m) plan.sight[j * G.nx + i] = 0; }
}

/** Land heights: water west of riverCols, rising east. Deterministic (Boomtown's shape without the dice). */
function makeLand(L) {
  const { w, h, riverCols } = L, height = new Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const river = x < riverCols ? 0 : 0.08 + (x - riverCols) * 0.028;
    height[y * w + x] = Math.max(0, river + Math.sin(y * 0.35 + x * 0.2) * 0.02);
  }
  return { w, h, height, level: 0.04, baseLevel: 0.04, surge: 0 };
}

/** The world town_plan.js reads: land plus places (id = the place key). */
export function makeWorld(data = TOWN_DATA) {
  return { land: makeLand(data.land), places: data.places.map((p) => ({ id: p.key, ...p })) };
}

/** Build the town once: { data, world, plan, U } plus helpers. opts go to makePlan (TOWN overrides). */
export function makeTown(data = TOWN_DATA, opts = {}) {
  const world = makeWorld(data);
  const plan = makePlan(world, { streetsX: data.streets.x, streetsY: data.streets.y, ...opts });
  const U = plan.U;
  // solid props (3D_engine's 1924 props: crates, closets, sentry boxes, sandbags, the checkpoint, the flagpole) block
  // walking by their own footprints, so nobody walks through or stands on them; bushes and wire don't (engine PROP_SOLID)
  const objects = townObjects(data, U);
  plan.sight = Float32Array.from(plan.grid.cost); // what blocks sight: walls, water and props taller than an eye (below), not low props
  for (const o of objects) if (o.solid) blockRect(plan, solidRect(o));
  for (const o of objects) if (o.solid && o.h >= OBJECTS.sightH) blockSight(plan, solidRect(o));
  plan.objects = objects;
  const town = { data, world, plan, U };

  /** A named spot in metres, nudged onto walkable ground. */
  town.spot = (key) => {
    const c = data.spots[key];
    if (!c) throw new Error(`unknown spot: ${key}`);
    return nearestWalkable(plan, c[0] * U, c[1] * U);
  };
  /** Where people stand to enter a place (its door), or the middle of an open place. */
  town.placeSpot = (key) => {
    const p = placeOf(plan, key);
    if (!p) throw new Error(`unknown place: ${key}`);
    if (p.door) return { x: p.door.sx, z: p.door.sz };
    return nearestWalkable(plan, (p.rect[0] + p.rect[2]) / 2, (p.rect[1] + p.rect[3]) / 2);
  };
  /** A room inside a building: its place key and where people stand to enter it. */
  town.room = (key) => {
    const r = data.rooms[key];
    if (!r) throw new Error(`unknown room: ${key}`);
    return { key, ...r, door: town.placeSpot(r.place) };
  };
  /** Any location key (spot, stash, room or place) to metres. */
  town.where = (key) => {
    if (data.spots[key]) return town.spot(key);
    if (data.stashes?.[key]) { const st = data.stashes[key]; if (st.room) return town.room(st.room).door; const c = st.at; return nearestWalkable(plan, c[0] * U, c[1] * U); }
    if (data.rooms[key]) return town.room(key).door;
    return town.placeSpot(key);
  };
  /** Walking route between two location keys (or {x,z} points): points in metres, and its length. */
  town.route = (a, b) => {
    const pa = typeof a === 'string' ? town.where(a) : a, pb = typeof b === 'string' ? town.where(b) : b;
    const pts = findPath(plan, pa, pb);
    return { pts, length: pts ? pathLength(pts) : Infinity };
  };
  /** Places by game role (tribunal, jail, execution_yard, residence, shell). */
  town.byRole = (role) => data.places.filter((p) => p.role === role);
  return town;
}

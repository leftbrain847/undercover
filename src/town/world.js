// The town as data: Undercover's own town as a 3D_engine town spec (data/town_spec.json: roads, sidewalks, lots with
// buildings, walls with a gate, a river) planned by the engine's planTown and walked on the engine's walk grid
// (townWalkGrid: footprints, walls, solid props). The game data (named spots, rooms, stashes, roles, the props) stays in
// data/town.json in map cells. Pure (no three.js, no DOM), so it runs in node.
//
// Frame: the game's metres are the old ones (map cell (x, y) is at (x * 2.5, y * 2.5)) so the scripted day, the spots and
// the tests keep their coordinates. The engine's grid starts a margin of cells earlier (the perimeter wall stands outside
// the land), so engine metres = game metres + TOWN_FRAME.margin * cell. The walk grids are shifted to the game frame; the
// renderer moves the engine's town group by `-town.off`.
import TOWN_DATA from '../../data/town.json' with { type: 'json' };
import TOWN_SPEC from '../../data/town_spec.json' with { type: 'json' };
import { planTown } from '../../vendor/3d_engine/town_plan.js';
import { townWalkGrid, townFindPath, townWalkable, townNearestWalkable, townSurfaceY } from '../../vendor/3d_engine/town_walk.js';
import { ensureEngine } from './engine.js';
import { townObjects, OBJECTS } from './objects.js';

export const TOWN_FRAME = { margin: 2, near: 60, doorStand: 1.0 }; // cells of margin round the land; how far (m) a spot may be nudged onto open ground; m in front of a door where people stand

/** Shift a rect-ish { minX, maxX, minZ, maxZ } from the engine frame to the game frame. */
const shiftRect = (r, off) => ({ ...r, minX: r.minX - off, maxX: r.maxX - off, minZ: r.minZ - off, maxZ: r.maxZ - off });

/** Build the town once: { data, spec, plan, grid, sight, U, off, ... } plus helpers (all in game metres). */
export function makeTown(data = TOWN_DATA, spec = TOWN_SPEC) {
  ensureEngine();
  const U = spec.grid.cell, off = TOWN_FRAME.margin * U;
  const objects = townObjects(data, U); // game frame
  const planSpec = { ...spec, objects: objects.map((o) => ({ id: o.id, kind: o.kind, at: [o.x + off, o.z + off], heading: o.heading })) };
  const plan = planTown(planSpec);
  const grid = townWalkGrid(plan); grid.x0 = -off; grid.z0 = -off; // the game frame
  // sight: only walls, water and props at least an eye tall stop it (not low ones like sandbags), so it has its own grid
  const tall = new Set(objects.filter((o) => o.solid && o.h >= OBJECTS.sightH).map((o) => o.id));
  const sight = townWalkGrid({ ...plan, walkable: [{ minX: 0, minZ: 0, maxX: plan.size.x, maxZ: plan.size.z }], footprints: [...plan.footprints, ...plan.lots.filter((l) => l.use === 'water').map((l) => l.rect)], doors: [], objects: (plan.objects ?? []).filter((o) => tall.has(o.id)) }); sight.x0 = -off; sight.z0 = -off;
  const town = { data, spec, plan, grid, sight, U, off, objects, size: { x: plan.size.x - 2 * off, z: plan.size.z - 2 * off } };
  const placeLot = new Map(plan.places.map((p) => [p.id, plan.lots.find((l) => l.id === p.lot)]));

  town.walkable = (x, z) => townWalkable(grid, x, z);
  /** The ground's height at (x, z) in metres: 0 on a road, one curb up on sidewalks, open lots and building floors. */
  town.surfaceY = (x, z) => townSurfaceY(grid, x, z);
  town.seesThrough = (x, z) => townWalkable(sight, x, z);
  /** The nearest open spot to (x, z) (the point itself when open). */
  town.nearest = (x, z, r = TOWN_FRAME.near) => townNearestWalkable(grid, x, z, r) ?? { x, z };
  /** A route on foot: [{ x, z }] from a to b (a alone when there is none). */
  town.findPath = (a, b) => townFindPath(grid, town.nearest(a.x, a.z), town.nearest(b.x, b.z)) ?? [{ x: a.x, z: a.z }];

  /** A building's door in game metres: { x, z, heading, outside, stand } stand: where people stand to go in. */
  town.door = (key) => {
    const d = plan.doors.find((q) => q.place === key); if (!d) return null;
    const nx = Math.sin(d.heading), nz = Math.cos(d.heading), K = TOWN_FRAME.doorStand;
    return { x: d.x - off, z: d.z - off, heading: d.heading, outside: { x: d.outside.x - off, z: d.outside.z - off }, stand: { x: d.outside.x - off + nx * K, z: d.outside.z - off + nz * K } };
  };
  town.lotRect = (key) => { const l = placeLot.get(key); return l ? shiftRect(l.rect, off) : null; };
  /** A named spot in metres, nudged onto walkable ground. */
  town.spot = (key) => {
    const c = data.spots[key];
    if (!c) throw new Error(`unknown spot: ${key}`);
    return town.nearest(c[0] * U, c[1] * U);
  };
  /** Where people stand to enter a place (its door), or the middle of an open place. */
  town.placeSpot = (key) => {
    const d = town.door(key);
    if (d) return town.nearest(d.stand.x, d.stand.z);
    const r = town.lotRect(key); if (!r) throw new Error(`unknown place: ${key}`);
    return town.nearest((r.minX + r.maxX) / 2, (r.minZ + r.maxZ) / 2);
  };
  // named spots never move, so each is looked up once (the sim asks for every stash's spot every tick, and each lookup scans up to
  // TOWN_FRAME.near m of the grid for open ground: 10 ms a tick before this); callers get their own copy
  const once = (f) => { const seen = new Map(); return (key) => { let v = seen.get(key); if (v === undefined) seen.set(key, v = f(key)); return structuredClone(v); }; };
  town.spot = once(town.spot); town.placeSpot = once(town.placeSpot);
  /** A room inside a building: its place key and where people stand to enter it. */
  town.room = (key) => {
    const r = data.rooms[key];
    if (!r) throw new Error(`unknown room: ${key}`);
    return { key, ...r, door: town.placeSpot(r.place) };
  };
  /** Any location key (spot, stash, room or place) to metres. */
  town.where = once((key) => {
    if (data.spots[key]) return town.spot(key);
    if (data.stashes?.[key]) { const st = data.stashes[key]; if (st.room) return town.room(st.room).door; return town.nearest(st.at[0] * U, st.at[1] * U); }
    if (data.rooms[key]) return town.room(key).door;
    return town.placeSpot(key);
  });
  /** Walking route between two location keys (or {x,z} points): points in metres, and its length. */
  town.route = (a, b) => {
    const pa = typeof a === 'string' ? town.where(a) : a, pb = typeof b === 'string' ? town.where(b) : b;
    const pts = town.findPath(pa, pb);
    return { pts, length: pts.reduce((s, p, i) => (i ? s + Math.hypot(p.x - pts[i - 1].x, p.z - pts[i - 1].z) : 0), 0) };
  };
  /** Places by game role (tribunal, jail, execution_yard, residence, shell). */
  town.byRole = (role) => data.places.filter((p) => p.role === role);
  /** What the minimap and the camera need, in game metres: bounds, road and sidewalk rects, building footprints. */
  const rectArr = (r) => [r.minX - off, r.minZ - off, r.maxX - off, r.maxZ - off];
  town.view = {
    bounds: { minX: -off, minZ: -off, maxX: plan.size.x - off, maxZ: plan.size.z - off },
    roads: plan.walkable.filter((r) => r.kind === 'road').map(rectArr),
    walks: plan.walkable.filter((r) => r.kind === 'sidewalk').map(rectArr),
    footprints: plan.footprints.map((f) => ({ lot: f.lot, rect: rectArr(f) })),
  };
  /** The perimeter wall in game metres: the inside face of its centre line is `x0 z0 x1 z1`; the gate: { x, z, width }. */
  const W = plan.walls.find((w) => w.kind === 'perimeter'), pts = W.cells, g = W.gates[0];
  const xs = W.segments.flatMap((s) => [s.x0, s.x1]), zs = W.segments.flatMap((s) => [s.z0, s.z1]);
  town.perimeter = { x0: Math.min(...xs) - off, z0: Math.min(...zs) - off, x1: Math.max(...xs) - off, z1: Math.max(...zs) - off, thickness: W.thickness, gate: { x: g.x - off, z: g.z - off, width: g.width }, height: W.height };
  void pts;
  /** The terrace (retaining) wall in game metres, for the opening climb: { a, b, height, thick, top }. */
  const R = plan.walls.find((w) => w.kind === 'retaining'), s0 = R.segments[0];
  town.retaining = { a: { x: s0.x0 - off, z: s0.z0 - off }, b: { x: s0.x1 - off, z: s0.z1 - off }, height: R.height, thick: R.thickness, top: R.height };
  town.vaultWalls = [{ id: 'terrace', a: town.retaining.a, b: town.retaining.b, thick: town.retaining.thick }]; // walls the player can climb (sim: vaultPoint)
  return town;
}

// Where you enter and leave: a spot just inside the perimeter wall, about equidistant by walking route from the jail
// and from the truck stop. Computed from the town's walk grid (two flood fills), so it moves if the town does.
import { walkable } from '../town/town_plan.js';

/** Walking distance in metres from `from` to every walkable grid cell (Infinity where unreachable). */
export function floodMetres(plan, from) {
  const G = plan.grid, N = G.nx * G.nz, dist = new Float64Array(N).fill(Infinity);
  const ci = Math.floor((from.x - G.x0) / G.g), cj = Math.floor((from.z - G.z0) / G.g), s = cj * G.nx + ci;
  if (ci < 0 || cj < 0 || ci >= G.nx || cj >= G.nz || G.cost[s] <= 0) return dist;
  const heap = [[0, s]];
  const push = (d, k) => { heap.push([d, k]); let i = heap.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
  const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let i = 0; for (;;) { const l = 2 * i + 1, r = l + 1; let m = i; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } } return top; };
  dist[s] = 0;
  while (heap.length) {
    const [d, k] = pop(); if (d > dist[k]) continue;
    const i = k % G.nx, j = (k - i) / G.nx;
    for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
      if (!di && !dj) continue;
      const ni = i + di, nj = j + dj; if (ni < 0 || nj < 0 || ni >= G.nx || nj >= G.nz) continue;
      const nk = nj * G.nx + ni; if (G.cost[nk] <= 0) continue;
      if (di && dj && (G.cost[j * G.nx + ni] <= 0 || G.cost[nj * G.nx + i] <= 0)) continue; // no cutting wall corners
      const nd = d + (di && dj ? Math.SQRT2 : 1) * G.g; if (nd < dist[nk]) { dist[nk] = nd; push(nd, nk); }
    }
  }
  return dist;
}

const cache = new WeakMap();

/**
 * The entry/exit point: { x, z, side, fromJail, fromTruck } (metres). Candidates run along the wall's inside edge every
 * `step` m, skipping the gate; among those within `tolerance` m of equal walking distance from the jail and the truck
 * stop, the one with the shortest total walk wins (the closest to equal if none is that even).
 */
export function perimeterExit(T, P, jailAt, truckAt) {
  const key = JSON.stringify([P, jailAt, truckAt]), hit = cache.get(T)?.get(key);
  if (hit) return hit;
  const W = T.data.wall, U = T.U, L = T.world.land, plan = T.plan, off = P.inside;
  const x0 = W.inset * U + off, z0 = W.inset * U + off, x1 = L.w * U - W.inset * U - off, z1 = L.h * U - W.inset * U - off;
  const gx = W.gate.x * U, gClear = (W.gate.width * U) / 2 + P.gateClear;
  const dJ = floodMetres(plan, jailAt), dT = floodMetres(plan, truckAt), G = plan.grid;
  const at = (x, z) => { const i = Math.floor((x - G.x0) / G.g), j = Math.floor((z - G.z0) / G.g); return i < 0 || j < 0 || i >= G.nx || j >= G.nz ? Infinity : j * G.nx + i; };
  const cands = [];
  const side = (name, ax, az, bx, bz) => {
    const n = Math.max(1, Math.round(Math.hypot(bx - ax, bz - az) / P.step));
    for (let t = 0; t <= n; t++) cands.push({ side: name, x: ax + ((bx - ax) * t) / n, z: az + ((bz - az) * t) / n });
  };
  side('north', x0, z0, x1, z0); side('east', x1, z0, x1, z1); side('south', x1, z1, x0, z1); side('west', x0, z1, x0, z0);
  const ok = cands.filter((c) => walkable(plan, c.x, c.z) && !(c.side === 'north' && Math.abs(c.x - gx) < gClear))
    .map((c) => ({ ...c, fromJail: dJ[at(c.x, c.z)], fromTruck: dT[at(c.x, c.z)] })).filter((c) => Number.isFinite(c.fromJail) && Number.isFinite(c.fromTruck));
  if (!ok.length) throw new Error('no walkable spot along the perimeter wall');
  const gap = (c) => Math.abs(c.fromJail - c.fromTruck), total = (c) => c.fromJail + c.fromTruck;
  const even = ok.filter((c) => gap(c) <= P.tolerance);
  const best = even.length ? even.reduce((a, b) => (total(b) < total(a) ? b : a)) : ok.reduce((a, b) => (gap(b) < gap(a) ? b : a));
  const out = { x: best.x, z: best.z, side: best.side, fromJail: +best.fromJail.toFixed(1), fromTruck: +best.fromTruck.toFixed(1) };
  if (!cache.has(T)) cache.set(T, new Map());
  cache.get(T).set(key, out);
  return out;
}

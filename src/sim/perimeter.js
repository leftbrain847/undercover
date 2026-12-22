// Where you enter and leave: a spot just inside the perimeter wall, about equidistant by walking route from the jail
// and from the truck stop. Computed from the town's walk grid (two flood fills), so it moves if the town does.

/** Walking distance in metres from `from` to every cell of the town's walk grid (Infinity where unreachable). */
export function floodMetres(grid, from) {
  const G = grid, N = G.w * G.h, dist = new Float64Array(N).fill(Infinity), g = G.cell;
  const ci = Math.floor((from.x - (G.x0 || 0)) / g), cj = Math.floor((from.z - (G.z0 || 0)) / g), s = cj * G.w + ci;
  if (ci < 0 || cj < 0 || ci >= G.w || cj >= G.h || G.blocked[s]) return dist;
  const heap = [[0, s]];
  const push = (d, k) => { heap.push([d, k]); let i = heap.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
  const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let i = 0; for (;;) { const l = 2 * i + 1, r = l + 1; let m = i; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } } return top; };
  dist[s] = 0;
  while (heap.length) {
    const [d, k] = pop(); if (d > dist[k]) continue;
    const i = k % G.w, j = (k - i) / G.w;
    for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
      if (!di && !dj) continue;
      const ni = i + di, nj = j + dj; if (ni < 0 || nj < 0 || ni >= G.w || nj >= G.h) continue;
      const nk = nj * G.w + ni; if (G.blocked[nk]) continue;
      if (di && dj && (G.blocked[j * G.w + ni] || G.blocked[nj * G.w + i])) continue; // no cutting wall corners
      const nd = d + (di && dj ? Math.SQRT2 : 1) * g; if (nd < dist[nk]) { dist[nk] = nd; push(nd, nk); }
    }
  }
  return dist;
}

/** The wall's gates other than the town's own: { x, z, side } on its centre line. The renderer fills the one at the exit with a low wall (town3d.js breachAt). */
export function lowStretches(T) {
  const W = T.perimeter, out = [];
  for (const w of T.spec?.walls ?? []) if (w.kind === 'perimeter') for (const g of w.gates ?? []) {
    const x = (g.at[0] + 0.5) * T.U - T.off, z = (g.at[1] + 0.5) * T.U - T.off; if (Math.hypot(x - W.gate.x, z - W.gate.z) < 1) continue;
    out.push({ x, z, side: [['north', Math.abs(z - W.z0)], ['east', Math.abs(x - W.x1)], ['south', Math.abs(z - W.z1)], ['west', Math.abs(x - W.x0)]].sort((p, q) => p[1] - q[1])[0][0] });
  } return out;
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
  const W = T.perimeter, off = P.inside + W.thickness / 2, G = T.grid;
  const x0 = W.x0 + off, z0 = W.z0 + off, x1 = W.x1 - off, z1 = W.z1 - off;
  const gx = W.gate.x, gClear = W.gate.width / 2 + P.gateClear;
  const dJ = floodMetres(G, jailAt), dT = floodMetres(G, truckAt);
  const at = (x, z) => { const i = Math.floor((x - G.x0) / G.cell), j = Math.floor((z - G.z0) / G.cell); return i < 0 || j < 0 || i >= G.w || j >= G.h ? Infinity : j * G.w + i; };
  const cands = [];
  const side = (name, ax, az, bx, bz) => {
    const n = Math.max(1, Math.round(Math.hypot(bx - ax, bz - az) / P.step));
    for (let t = 0; t <= n; t++) cands.push({ side: name, x: ax + ((bx - ax) * t) / n, z: az + ((bz - az) * t) / n });
  };
  side('north', x0, z0, x1, z0); side('east', x1, z0, x1, z1); side('south', x1, z1, x0, z1); side('west', x0, z1, x0, z0);
  const ok = cands.filter((c) => T.walkable(c.x, c.z) && !(c.side === 'north' && Math.abs(c.x - gx) < gClear))
    .map((c) => ({ ...c, fromJail: dJ[at(c.x, c.z)], fromTruck: dT[at(c.x, c.z)] })).filter((c) => Number.isFinite(c.fromJail) && Number.isFinite(c.fromTruck));
  if (!ok.length) throw new Error('no walkable spot along the perimeter wall');
  const gap = (c) => Math.abs(c.fromJail - c.fromTruck), total = (c) => c.fromJail + c.fromTruck;
  const even = ok.filter((c) => gap(c) <= P.tolerance);
  let best = even.length ? even.reduce((a, b) => (total(b) < total(a) ? b : a)) : ok.reduce((a, b) => (gap(b) < gap(a) ? b : a));
  // the low stretch: the wall's other gate, when it is within P.lowWall m of that spot, is where you can really get over
  const low = P.lowWall > 0 ? lowStretches(T).filter((g) => g.side === best.side).map((g) => ({ ...g, d: Math.hypot(best.x - g.x, best.z - g.z) })).filter((g) => g.d <= P.lowWall).sort((a, b) => a.d - b.d)[0] : null;
  if (low) { const along = low.side === 'east' || low.side === 'west', x = along ? best.x : low.x, z = along ? low.z : best.z; if (T.walkable(x, z)) best = { side: low.side, x, z, fromJail: dJ[at(x, z)], fromTruck: dT[at(x, z)] }; }
  const out = { x: best.x, z: best.z, side: best.side, fromJail: +best.fromJail.toFixed(1), fromTruck: +best.fromTruck.toFixed(1) };
  if (!cache.has(T)) cache.set(T, new Map());
  cache.get(T).set(key, out);
  return out;
}

/**
 * Where the hero starts (J, 2026-12-21: he started in the narrow grass strip between the wall and a building): the nearest street
 * cell to the entry within `maxM`, else the entry itself. Returns { x, z, heading } in metres, heading toward the town's centre
 * (0 = +z) so the opening looks into town. The entry stays where you slip away. Pure: reads the plan's road tiles.
 */
export function startSpot(T, entry, maxM) {
  const G = T.plan.grid, cell = G.cell, off = T.off, toward = (x, z) => Math.atan2(T.size.x / 2 - x, T.size.z / 2 - z);
  let best = null;
  if (maxM > 0) {
    const ex = entry.x + off, ez = entry.z + off, R = Math.ceil(maxM / cell);
    const ci = Math.floor(ex / cell), cj = Math.floor(ez / cell);
    for (let j = cj - R; j <= cj + R; j++) for (let i = ci - R; i <= ci + R; i++) {
      if (i < 0 || j < 0 || i >= G.w || j >= G.h || T.plan.tiles[j * G.w + i] !== 'road') continue;
      const x = (i + 0.5) * cell - off, z = (j + 0.5) * cell - off, d = Math.hypot(x - entry.x, z - entry.z);
      if (d <= maxM && T.walkable(x, z) && (!best || d < best.d)) best = { x, z, d };
    }
  }
  const at = best ?? entry;
  return { x: at.x, z: at.z, heading: toward(at.x, at.z) };
}

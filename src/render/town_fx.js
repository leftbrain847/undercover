// Small reuse drop-ins on the town, from 3D_engine pieces: chimney smoke on a few roofs (motes.js smoke) and dust in the
// jail (motes.js dust). Lantern, fountain, ropes and the garden path join here in their own PRs. No new gameplay: all of
// it is scenery, and everything tunable is in TOWN_FX. Positions are in the game's metres (the town group's frame).
import * as THREE from 'three';
import { motesEmitter } from '../../vendor/3d_engine/motes.js';
import { flame, setFlameState } from '../../vendor/3d_engine/flame.js';
import { liquidSurface } from '../../vendor/3d_engine/liquid.js';
import { steppingStone } from '../../vendor/3d_engine/stepping_stone.js';
import { whipRope, updateWhipRope, WHIP_ROPE } from '../../vendor/3d_engine/whip_rope.js';
import { createBuilder } from './geo.js';

export const TOWN_FX = {
  chimneys: { // a brick stack on the roof and smoke rising from it; `at` is the fraction across the building's footprint (x, z)
    stack: { w: 0.7, h: 1.3, color: '#8a5a44', sink: 0.4 }, // m; sink: how far the stack goes down into the roof (the roof is lower than the building's height at its edges)
    smoke: { lift: 0.1, seeds: 20 }, // m above the stack top; first seed
    list: [
      { building: 'diner', at: [0.25, 0.3] },
      { building: 'tena', at: [0.7, 0.5] },
      { building: 'elm1', at: [0.3, 0.5] },
      { building: 'hill', at: [0.2, 0.7] },
      { building: 'board1', at: [0.75, 0.3] },
      { building: 'clarion', at: [0.5, 0.65] },
    ],
  },
  lanterns: { // wall lanterns beside street doors (flame.js 'lantern', in a small iron housing); no PointLights (a phone pays for each)
    lit: true, // the game is set at dusk, so they burn the whole run; false puts them all out
    side: 1.25, height: 2.4, out: 0.28, // m: along the wall from the door, up from the street, out from the wall
    housing: { w: 0.18, h: 0.3, color: '#2b2b2b', cap: '#3a3a3a', arm: { w: 0.05, len: 0.28, color: '#2b2b2b' } },
    list: [ // [building, side: -1 left of the door, +1 right]
      ['precinct', 1], ['cityhall', -1], ['bank', 1], ['clarion', -1], ['diner', 1], ['jazz', -1], ['church', 1], ['tena', 1], ['tenb', -1], ['hill', -1],
    ],
  },
  fountain: { // the plaza fountain at the market (the solid object in data/town.json; the footprint is in src/town/objects.js)
    id: 'plaza_fountain',
    wall: { thick: 0.35, height: 0.55, color: '#bfb49c', cap: '#d3c9b0', capH: 0.08 }, // the basin's stone rim, m
    water: { inset: 0.35, y: 0.38, seed: 5 }, // the water sits inside the rim, at this height
    pedestal: { r: 0.28, h: 1.0, bowlR: 0.7, bowlH: 0.18, color: '#cfc4aa', spoutR: 0.1, spoutH: 0.45 }, // the column and top bowl in the middle
  },
  lines: { // washing lines between posts in the two yards (the posts are solid objects in data/town.json, line_post_N), and bunting between the gate's flag poles
    post: { r: 0.06, color: '#6b4a2e' },
    washing: {
      list: [{ posts: ['line_post_1', 'line_post_2'], y: 2.15 }, { posts: ['line_post_3', 'line_post_4'], y: 2.15 }], // y: the rope's height at the posts, m
      cloth: { n: 5, w: 0.55, h: 0.7, thick: 0.03, drop: 0.04, colors: ['#e9e4d6', '#b9c6d6', '#c97b6a', '#d9cfa5', '#8aa08a'] }, // pieces hung from the rope, evenly spaced
    },
    bunting: { // a rope between the two gate flag poles, with small pennants in the regime's colours
      y: 10.3, zOffset: 0, pennants: 9, w: 0.4, h: 0.5, thick: 0.03, colors: ['#2f6b3a', '#f2d04a', '#b3302c'],
    },
  },
  path: { // a stepping-stone garden path out from the residence's street door (stepping_stone.js); decoration you walk over
    building: 'hill', count: 4, first: 1.0, pitch: 1.05, // m from the door to the first stone, between stones
    stone: [0.7, 0.55], wobble: 0.14, lift: 0.03, seed: 4, // stone size along and across the path, sideways wobble (m), how far the top sits over the ground
  },
  jailDust: { room: 'jail', volume: { w: 6, h: 2.6, d: 5 }, y: 0.3, seed: 31 }, // the cell block's air in the lamp light
};

/** Chimney placements for the buildings the town has: [{ building, x, z, y }] in game metres (y: the stack's top). Pure. */
export function chimneySpots(buildings, C = TOWN_FX.chimneys) {
  const out = [];
  for (const c of C.list) {
    const b = buildings.find((q) => q.key === c.building); if (!b) continue;
    const [x0, z0, x1, z1] = b.rect;
    out.push({ building: c.building, x: x0 + (x1 - x0) * c.at[0], z: z0 + (z1 - z0) * c.at[1], y: b.h - C.stack.sink + C.stack.h });
  }
  return out;
}

/** Brick stacks and their smoke, one group: { group }. buildings: town3d.info.buildings. */
export function buildChimneys(buildings, C = TOWN_FX.chimneys) {
  const group = new THREE.Group(); group.name = 'chimneys'; const B = createBuilder();
  chimneySpots(buildings, C).forEach((s, i) => {
    B.block(s.x, s.y - C.stack.h, s.z, C.stack.w, C.stack.h, C.stack.w, C.stack.color);
    const sm = motesEmitter('smoke', { seed: C.smoke.seeds + i }); sm.position.set(s.x, s.y + C.smoke.lift, s.z); group.add(sm);
  });
  group.add(B.mesh(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 })));
  return { group };
}

/** Dust in the air of the jail: an emitter in the room's group (room frame: floor at y = 0, centred). */
export function jailDust(C = TOWN_FX.jailDust) {
  const d = motesEmitter('dust', { seed: C.seed, volume: C.volume }); d.position.set(0, C.y, 0); d.name = 'jail_dust';
  return d;
}

/** Where each lantern hangs: [{ building, x, y, z, heading }] from the doors (info.doors); heading faces out from the wall. Pure. */
export function lanternSpots(doors, C = TOWN_FX.lanterns) {
  const out = [];
  for (const [key, side] of C.list) {
    const d = doors.find((q) => q.key === key); if (!d) continue;
    const ox = Math.sin(d.heading), oz = Math.cos(d.heading), lx = Math.cos(d.heading) * side * C.side, lz = -Math.sin(d.heading) * side * C.side;
    out.push({ building: key, x: d.x + lx + ox * C.out, y: C.height, z: d.z + lz + oz * C.out, heading: d.heading, wallX: d.x + lx, wallZ: d.z + lz });
  }
  return out;
}

/** Wall lanterns: an arm and an iron housing (one merged mesh) and a small flame in each. { group, flames, setLit(on) } */
export function buildLanterns(doors, C = TOWN_FX.lanterns) {
  const group = new THREE.Group(); group.name = 'lanterns'; const B = createBuilder(), flames = [], H = C.housing;
  lanternSpots(doors, C).forEach((s, i) => {
    const ox = Math.sin(s.heading), oz = Math.cos(s.heading);
    B.block(s.wallX + ox * H.arm.len / 2, s.y + H.h * 0.6, s.wallZ + oz * H.arm.len / 2, H.arm.w, H.arm.w, H.arm.len, H.arm.color, s.heading);
    B.block(s.x, s.y, s.z, H.w, H.h, H.w, H.color, s.heading);
    B.block(s.x, s.y + H.h, s.z, H.w + 0.06, 0.05, H.w + 0.06, H.cap, s.heading);
    const f = flame('lantern', { seed: 40 + i, light: false }); f.position.set(s.x, s.y + H.h * 0.2, s.z); group.add(f); flames.push(f);
  });
  group.add(B.mesh(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 })));
  const setLit = (on) => { for (const f of flames) setFlameState(f, { on: on ? 1 : 0 }, { snap: true }); group.userData.lit = !!on; };
  setLit(C.lit);
  return { group, flames, setLit };
}

/** The fountain: a stone basin (four rim walls, a pedestal and a bowl in one merged mesh) with the engine's water in it. */
export function buildFountain(objects, renderer, C = TOWN_FX.fountain) {
  const o = objects.find((q) => q.id === C.id); if (!o) return null;
  const group = new THREE.Group(); group.name = 'fountain'; group.position.set(o.x, o.y ?? 0, o.z); group.rotation.y = o.heading;
  const B = createBuilder(), W = C.wall, hw = o.w / 2, hd = o.d / 2, P = C.pedestal;
  for (const sgn of [-1, 1]) {
    B.block(0, 0, sgn * (hd - W.thick / 2), o.w, W.height, W.thick, W.color); B.block(0, W.height, sgn * (hd - W.thick / 2), o.w, W.capH, W.thick + 0.1, W.cap);
    B.block(sgn * (hw - W.thick / 2), 0, 0, W.thick, W.height, o.d - 2 * W.thick, W.color); B.block(sgn * (hw - W.thick / 2), W.height, 0, W.thick + 0.1, W.capH, o.d - 2 * W.thick, W.cap);
  }
  B.cyl(0, 0, 0, P.r, P.r * 0.8, P.h, P.color, 10); B.cyl(0, P.h, 0, P.bowlR, P.r, P.bowlH, P.color, 12); B.cyl(0, P.h + P.bowlH, 0, P.spoutR, P.spoutR * 0.6, P.spoutH, P.color, 8);
  group.add(B.mesh(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 })));
  const w = liquidSurface('water', { len: o.w - 2 * C.water.inset, wid: o.d - 2 * C.water.inset, seed: C.water.seed, renderer }); w.position.y = C.water.y; group.add(w);
  return { group, object: o };
}

/** The rope's height at fraction t along a span (same parabola as the engine's: sag at the middle = sagFrac x span). */
export const ropeY = (y, span, t, sag = 1) => y - WHIP_ROPE.rope.sagFrac * sag * span * 4 * t * (1 - t);

/** Washing lines and gate bunting: posts, whip ropes, and hanging pieces in one merged mesh. { group, ropes } */
export function buildLines(objects, gate, C = TOWN_FX.lines) {
  const group = new THREE.Group(); group.name = 'lines'; const B = createBuilder(), ropes = [];
  const rope = (a, b) => { const r = whipRope(); updateWhipRope(r, a, b); r.frustumCulled = false; group.add(r); ropes.push(r); return r; };
  C.washing.list.forEach((L) => {
    const [pa, pb] = L.posts.map((id) => objects.find((o) => o.id === id)); if (!pa || !pb) return;
    const y0 = pa.y ?? 0; for (const p of [pa, pb]) B.cyl(p.x, p.y ?? 0, p.z, C.post.r, C.post.r, L.y + 0.15, C.post.color, 6);
    const a = { x: pa.x, y: y0 + L.y, z: pa.z }, b = { x: pb.x, y: y0 + L.y, z: pb.z }, span = Math.hypot(b.x - a.x, b.z - a.z), W = C.washing.cloth, ang = Math.atan2(b.x - a.x, b.z - a.z);
    rope(a, b);
    for (let i = 0; i < W.n; i++) {
      const t = (i + 0.5) / W.n, yy = y0 + ropeY(L.y, span, t) - W.drop;
      B.block(a.x + (b.x - a.x) * t, yy - W.h, a.z + (b.z - a.z) * t, W.thick, W.h, W.w, W.colors[i % W.colors.length], ang);
    }
  });
  if (gate && C.bunting) {
    const K = C.bunting, a = { x: gate.towers[0], y: K.y, z: gate.z + K.zOffset }, b = { x: gate.towers[1], y: K.y, z: gate.z + K.zOffset }, span = b.x - a.x;
    rope(a, b);
    for (let i = 0; i < K.pennants; i++) { const t = (i + 0.5) / K.pennants; B.block(a.x + span * t, ropeY(K.y, span, t) - K.h - 0.03, a.z, K.w, K.h, K.thick, K.colors[i % K.colors.length]); }
  }
  group.add(B.mesh(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, side: THREE.DoubleSide })));
  return { group, ropes };
}

/** The garden path's stones: [{ x0, x1, z0, z1, y }] slabs out from the door along its outward direction. Pure; surfaceY(x, z) is the ground's height. */
export function pathSlabs(doors, surfaceY = () => 0, C = TOWN_FX.path) {
  const d = doors.find((q) => q.key === C.building); if (!d) return [];
  const ox = Math.sin(d.heading), oz = Math.cos(d.heading), out = [];
  for (let i = 0; i < C.count; i++) {
    const t = C.first + i * C.pitch, side = (i % 2 ? 1 : -1) * C.wobble, cx = d.x + ox * t + oz * side, cz = d.z + oz * t - ox * side;
    const alongX = Math.abs(ox) > 0.5, hx = (alongX ? C.stone[0] : C.stone[1]) / 2, hz = (alongX ? C.stone[1] : C.stone[0]) / 2;
    out.push({ x0: cx - hx, x1: cx + hx, z0: cz - hz, z1: cz + hz, y: surfaceY(cx, cz) + C.lift });
  }
  return out;
}

/** The garden path: one stepping stone per slab. */
export function buildPath(doors, surfaceY, C = TOWN_FX.path) {
  const group = new THREE.Group(); group.name = 'garden_path';
  pathSlabs(doors, surfaceY, C).forEach((slab, i) => group.add(steppingStone(slab, { seed: C.seed + i })));
  return { group };
}

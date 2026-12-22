// Nobody stands inside anybody (J, 2026-12-22). Two halves, both on the people as drawn, so the sim's routes and timing don't change:
//   createSpacing().update(people, hero, dt, open)   // people step aside for each other and for you, and drift back to their own line
//   createSlide().move(mv, hero, people, dt)          // your stick: you slide round people instead of walking through them
// Seated people and room stations stay where they are. Your comrade never blocks you, he gives way; and leaning on someone for
// `squeezeS` seconds lets you past, so nobody can shut you in.

export const SPACE = {
  gap: 0.62, block: 0.55, // m between two people's middles, and how near you can get to one
  back: 1.6, speed: 2.4, softSpeed: 7, most: 1.1, passes: 4, // how fast a side step fades (1/s), the fastest one (m/s; softSpeed for those who give way to you), the furthest from his own spot (m)
  side: 0.9, closing: 0.2, // people coming at each other also step to their right by this share, once closing faster than this (m/s)
  squeezeS: 0.8, squeezeFor: 1, // s
  soft: ['prisoner'], still: ['sit', 'down', 'climb'],
};

const up = (p, level = 0) => p.alive !== false && p.conscious !== false && !p.hidden && Math.abs((p.y ?? 0) - level) < 0.05 && !p.seized && !SPACE.still.includes(p.anim);
const hash = (s) => { let h = 2166136261; for (const c of String(s)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return (h >>> 0) / 4294967296; };

export function createSpacing(C = SPACE) {
  const kept = new Map(); // id -> { ox, oz, x, z }: his side step, and his own spot last frame
  /** people: drawn people; hero: { x, z } or null; open(x, z): can someone stand there; fixed(p): stays put; level: the floor's height (rooms stand a step up; people on another level are left alone). -> people, moved. */
  function update(people, hero, dt, open = () => true, fixed = () => false, level = 0) {
    const live = new Set(), list = people.filter((p) => up(p, level)).map((p) => {
      live.add(p.id); let k = kept.get(p.id), fresh = false; if (!k || Math.hypot(k.x - p.x, k.z - p.z) > 2) { fresh = true; kept.set(p.id, k = { ox: 0, oz: 0, x: p.x, z: p.z }); } // new here, or somewhere else at once
      const v = dt > 0 ? { x: (p.x - k.x) / dt, z: (p.z - k.z) / dt } : { x: 0, z: 0 }, fade = Math.exp(-C.back * dt); k.x = p.x; k.z = p.z;
      return { p, k, v, fresh, was: { x: p.x + k.ox, z: p.z + k.oz }, x: p.x + k.ox * fade, z: p.z + k.oz * fade, w: fixed(p) ? 0 : 1 };
    });
    for (const id of kept.keys()) if (!live.has(id)) kept.delete(id);
    if (hero) list.push({ p: { id: 'player' }, k: null, v: { x: 0, z: 0 }, x: hero.x, z: hero.z, w: 0 });
    for (let n = 0; n < C.passes; n++) for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
      const a = list[i], b = list[j], w = a.w + b.w; if (!w) continue; let dx = b.x - a.x, dz = b.z - a.z; if (Math.abs(dx) > C.gap || Math.abs(dz) > C.gap) continue; let d = Math.hypot(dx, dz); if (d >= C.gap) continue;
      if (d < 1e-3) { const t = hash(`${a.p.id}|${b.p.id}`) * Math.PI * 2; dx = Math.sin(t); dz = Math.cos(t); d = 0; } else { dx /= d; dz /= d; }
      const closing = (a.v.x - b.v.x) * dx + (a.v.z - b.v.z) * dz, s = closing > C.closing ? C.side : 0, need = C.gap - d, ux = dx - dz * s, uz = dz + dx * s;
      a.x -= ux * need * (a.w / w); a.z -= uz * need * (a.w / w); b.x += ux * need * (b.w / w); b.z += uz * need * (b.w / w);
    }
    const at = new Map();
    for (const q of list) {
      if (!q.k) continue; let mx = q.x - q.was.x, mz = q.z - q.was.z; const m = Math.hypot(mx, mz), cap = (C.soft.includes(q.p.id) ? C.softSpeed : C.speed) * dt; if (m > cap && !q.fresh) { mx *= cap / m; mz *= cap / m; }
      let ox = q.was.x + mx - q.p.x, oz = q.was.z + mz - q.p.z; const o = Math.hypot(ox, oz); if (o > C.most) { ox *= C.most / o; oz *= C.most / o; }
      if (open(q.p.x + ox, q.p.z + oz) || !open(q.p.x, q.p.z)) { q.k.ox = ox; q.k.oz = oz; } else { q.k.ox *= 0.8; q.k.oz *= 0.8; } // a wall in the way: he stays on his line
      at.set(q.p.id, q.k);
    }
    return people.map((p) => { const k = at.get(p.id); return k && (k.ox || k.oz) ? { ...p, x: p.x + k.ox, z: p.z + k.oz } : p; });
  }
  return { update };
}

export function createSlide(C = SPACE) {
  let held = 0, through = 0;
  return {
    /** mv: { dx, dz } (the push, world frame); hero: { x, z }; people: as drawn last frame. -> the push with whatever points into someone taken out. */
    move(mv, hero, people, dt) {
      through = Math.max(0, through - dt); const m = Math.hypot(mv.dx, mv.dz); if (m < 1e-6) { held = 0; return mv; } if (through > 0) return mv;
      let { dx, dz } = mv; const near = people.filter((p) => p.alive !== false && p.conscious !== false && !p.hidden && !C.soft.includes(p.id) && Math.hypot(p.x - hero.x, p.z - hero.z) < C.block + 0.1);
      for (let n = 0; n < 2; n++) for (const p of near) { const d = Math.hypot(p.x - hero.x, p.z - hero.z) || 1e-3, ux = (p.x - hero.x) / d, uz = (p.z - hero.z) / d, into = dx * ux + dz * uz; if (into > 0) { dx -= ux * into; dz -= uz * into; } }
      const left = Math.hypot(dx, dz), on = (dx * mv.dx + dz * mv.dz) / m; // on: how much of the push still goes where you want
      if (near.length && on < m * 0.35) { held += dt; if (held >= C.squeezeS) { held = 0; through = C.squeezeFor; } } else held = Math.max(0, held - dt * 0.5);
      if (near.length && left > 1e-3 && left < m) { const k = Math.min(m, Math.max(left, m * 0.6)) / left; if (left > m * 0.15) { dx *= k; dz *= k; } } // round someone at a fair pace, not a crawl
      return { ...mv, dx, dz };
    },
  };
}

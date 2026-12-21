// The translucent map, upper left: the walled town (roads and buildings) from above, every target and the prisoner,
// and you. A target taken down is crossed out; the prisoner turns green once freed. North up, fixed scale.
export const MINIMAP = {
  widthPx: 46, // height follows the town's shape
  background: 'rgba(30,20,12,0.2)', road: 'rgba(255,240,210,0.18)', building: 'rgba(255,240,210,0.1)', edge: 'rgba(255,255,255,0.3)',
  opacity: 0.75, // the whole map
  target: '#e5483a', down: 'rgba(229,72,58,0.55)', prisoner: '#5aa9e6', freed: '#7fd16a', me: '#ffffff',
  dotPx: 2.2,
  spreadM: 6, // marks closer than this fan out (the map is small: about 2 px)
};

/** What the map marks: [{ kind: 'target' | 'prisoner' | 'me', x, z, down?, freed?, heading? }]. Pure. */
export function mapMarks(s, C = MINIMAP) {
  const out = [];
  for (const p of s.people ?? []) {
    if (p.role === 'target') out.push({ kind: 'target', id: p.id, x: p.x, z: p.z, down: !p.alive || !p.conscious });
    else if (p.role === 'prisoner') out.push({ kind: 'prisoner', id: p.id, x: p.x, z: p.z, freed: !p.seized && (!!p.escaped || !!p.boarded || p.freed === true || (s.objectives ?? []).some((o) => o.id === 'free_prisoner' && o.status === 'done')) });
  }
  // people at the same spot (a group at a door) fan out so each shows
  for (let i = 0; i < out.length; i++) { let k = 0; for (let j = 0; j < i; j++) if (Math.hypot(out[j].x - out[i].x, out[j].z - out[i].z) < C.spreadM) k++; if (k) { out[i].x += C.spreadM * Math.cos(k * 2.1); out[i].z += C.spreadM * Math.sin(k * 2.1); } }
  out.push({ kind: 'me', x: s.player.x, z: s.player.z, heading: s.player.heading });
  return out;
}

/** Town metres to map px for bounds b ({ minX, minZ, maxX, maxZ }) and a map w px wide. */
export function toMap(b, w, x, z) { const k = w / (b.maxX - b.minX); return { x: (x - b.minX) * k, y: (z - b.minZ) * k }; }

/** Build the map into host. plan: the town plan (bounds, roads, footprints). Returns { update(state) }. */
export function createMinimap(host, plan, C = MINIMAP) {
  const b = plan.bounds, w = C.widthPx, h = Math.round(w * (b.maxZ - b.minZ) / (b.maxX - b.minX));
  const canvas = Object.assign(document.createElement('canvas'), { id: 'hud-map' });
  canvas.style.cssText = `position:fixed;left:calc(4px + env(safe-area-inset-left));top:calc(4px + env(safe-area-inset-top));width:${w}px;height:${h}px;border-radius:6px;pointer-events:none;opacity:${C.opacity}`;
  const dpr = Math.min(2, devicePixelRatio || 1); canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
  host.appendChild(canvas);
  // the town once, into an offscreen canvas
  const base = document.createElement('canvas'); base.width = canvas.width; base.height = canvas.height;
  const g = base.getContext('2d');
  if (g) {
    g.scale(dpr, dpr); g.fillStyle = C.background; g.fillRect(0, 0, w, h);
    const rect = (r, col) => { const a = toMap(b, w, r[0], r[1]), c = toMap(b, w, r[2], r[3]); g.fillStyle = col; g.fillRect(a.x, a.y, c.x - a.x, c.y - a.y); };
    for (const r of plan.roads ?? []) rect(r, C.road);
    for (const f of plan.footprints ?? []) rect(f.rect, C.building);
    g.strokeStyle = C.edge; g.lineWidth = 1; g.strokeRect(0.5, 0.5, w - 1, h - 1);
  }
  const x = canvas.getContext('2d');
  return {
    height: h,
    update(s) {
      if (!x) return;
      x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, canvas.width, canvas.height); x.drawImage(base, 0, 0); x.scale(dpr, dpr);
      const r = C.dotPx;
      for (const m of mapMarks(s)) {
        const p = toMap(b, w, m.x, m.z);
        x.save(); x.translate(p.x, p.y);
        if (m.kind === 'me') { x.rotate(-m.heading); x.fillStyle = C.me; x.beginPath(); x.moveTo(0, r * 1.6); x.lineTo(r, -r); x.lineTo(-r, -r); x.closePath(); x.fill(); }
        else if (m.kind === 'target' && m.down) { x.strokeStyle = C.down; x.lineWidth = 1.6; x.beginPath(); x.moveTo(-r, -r); x.lineTo(r, r); x.moveTo(r, -r); x.lineTo(-r, r); x.stroke(); }
        else { x.fillStyle = m.kind === 'target' ? C.target : m.freed ? C.freed : C.prisoner; x.strokeStyle = 'rgba(0,0,0,.5)'; x.beginPath(); x.arc(0, 0, r, 0, Math.PI * 2); x.fill(); x.stroke(); }
        x.restore();
      }
    },
  };
}

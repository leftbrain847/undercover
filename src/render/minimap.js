// The translucent map, upper left: the walled town (roads and buildings) from above, every target and the prisoner,
// and you. A target taken down is crossed out; the prisoner turns green once freed. The map turns so the camera's view
// is always up, you stay at the centre, and a small N shows where north is.
export const MINIMAP = {
  sizePx: 64, // the round map's width and height
  spanM: 90, // metres across the map
  baseScale: 3, // px per metre of the town drawn once, then turned and scaled each frame
  edgePx: 5, // marks beyond the map's rim are held this far inside it, so their direction still shows
  north: { text: 'N', color: '#ffe9a8', fontPx: 8, insetPx: 6 },
  background: 'rgba(30,20,12,0.2)', road: 'rgba(255,240,210,0.18)', building: 'rgba(255,240,210,0.1)', edge: 'rgba(255,255,255,0.3)',
  opacity: 0.75, // the whole map
  exit: '#7fd16a', target: '#e5483a', down: 'rgba(229,72,58,0.55)', prisoner: '#5aa9e6', freed: '#7fd16a', me: '#ffffff',
  areas: { ok: 'rgba(122,196,96,.75)', no: 'rgba(214,72,58,.6)' }, // buildings your clothes may go into, and may not
  dotPx: 2.2,
  spreadM: 6, // marks closer than this fan out (the map is small: about 2 px)
};

/** What the map marks: [{ kind: 'target' | 'prisoner' | 'exit' | 'me', x, z, down?, freed?, heading? }]. Pure. */
export function mapMarks(s, C = MINIMAP) {
  const out = [];
  for (const p of s.people ?? []) {
    if (p.role === 'target') out.push({ kind: 'target', id: p.id, x: p.x, z: p.z, down: !p.alive || !p.conscious });
    else if (p.role === 'prisoner') out.push({ kind: 'prisoner', id: p.id, x: p.x, z: p.z, freed: !p.seized && (!!p.escaped || !!p.boarded || p.freed === true || (s.objectives ?? []).some((o) => o.id === 'free_prisoner' && o.status === 'done')) });
  }
  // people at the same spot (a group at a door) fan out so each shows
  for (let i = 0; i < out.length; i++) { let k = 0; for (let j = 0; j < i; j++) if (Math.hypot(out[j].x - out[i].x, out[j].z - out[i].z) < C.spreadM) k++; if (k) { out[i].x += C.spreadM * Math.cos(k * 2.1); out[i].z += C.spreadM * Math.sin(k * 2.1); } }
  if (s.entry) out.push({ kind: 'exit', x: s.entry.x, z: s.entry.z }); // the exit marker: where you slip away (fixed, so it isn't fanned out)
  out.push({ kind: 'me', x: s.player.x, z: s.player.z, heading: s.player.heading });
  return out;
}

/** Where a town spot lands on the turned map: px from the map's centre (x right, y down), with you at 0,0 and the camera's
 *  view up. yaw is the camera's (0 looks toward -z). Beyond the rim the spot is pulled to it (clamped: true). Pure. */
export function mapPoint(hero, yaw, x, z, C = MINIMAP) {
  const k = C.sizePx / C.spanM, dx = (x - hero.x) * k, dz = (z - hero.z) * k, c = Math.cos(yaw), s = Math.sin(yaw);
  const px = dx * c - dz * s, py = dx * s + dz * c, lim = C.sizePx / 2 - C.edgePx, d = Math.hypot(px, py);
  return d > lim ? { x: (px * lim) / d, y: (py * lim) / d, clamped: true } : { x: px, y: py, clamped: false };
}
/** Where the N marker sits: on the rim, toward north (-z), as the camera sees it. Pure. */
export function northPoint(yaw, C = MINIMAP) { const r = C.sizePx / 2 - C.north.insetPx; return { x: r * Math.sin(yaw), y: -r * Math.cos(yaw) }; }

/** Town metres to map px for bounds b ({ minX, minZ, maxX, maxZ }) and a map w px wide. */
export function toMap(b, w, x, z) { const k = w / (b.maxX - b.minX); return { x: (x - b.minX) * k, y: (z - b.minZ) * k }; }

/** Build the map into host. plan: the town plan (bounds, roads, footprints). Returns { update(state, yaw) }. */
export function createMinimap(host, plan, C = MINIMAP) {
  const b = plan.bounds, w = C.sizePx, K = C.baseScale;
  const canvas = Object.assign(document.createElement('canvas'), { id: 'hud-map' });
  canvas.style.cssText = `position:fixed;left:calc(4px + env(safe-area-inset-left));top:calc(4px + env(safe-area-inset-top));width:${w}px;height:${w}px;border-radius:50%;pointer-events:none;opacity:${C.opacity}`;
  const dpr = Math.min(2, devicePixelRatio || 1); canvas.width = Math.round(w * dpr); canvas.height = Math.round(w * dpr);
  host.appendChild(canvas);
  // the town once, into an offscreen canvas at baseScale px per metre
  const base = document.createElement('canvas'); base.width = Math.ceil((b.maxX - b.minX) * K); base.height = Math.ceil((b.maxZ - b.minZ) * K);
  const g = base.getContext('2d');
  if (g) {
    g.scale(K, K); g.translate(-b.minX, -b.minZ);
    const rect = (r, col) => { g.fillStyle = col; g.fillRect(r[0], r[1], r[2] - r[0], r[3] - r[1]); };
    for (const r of [...(plan.walks ?? []), ...(plan.roads ?? [])]) rect(r, C.road);
    for (const f of plan.footprints ?? []) rect(f.rect, C.building);
    g.strokeStyle = C.edge; g.lineWidth = 1 / K * 2; g.strokeRect(b.minX, b.minZ, b.maxX - b.minX, b.maxZ - b.minZ);
  }
  const x = canvas.getContext('2d');
  return {
    height: w,
    update(s, yaw = 0) {
      if (!x) return;
      const me = s.player, c = w / 2, k = w / C.spanM;
      x.setTransform(dpr, 0, 0, dpr, 0, 0); x.clearRect(0, 0, w, w);
      x.save(); x.beginPath(); x.arc(c, c, c - 0.5, 0, Math.PI * 2); x.clip();
      x.fillStyle = C.background; x.fillRect(0, 0, w, w);
      x.translate(c, c); x.rotate(yaw); x.scale(k, k); x.translate(-me.x, -me.z); // the town, turned so the camera's view is up
      x.drawImage(base, b.minX, b.minZ, b.maxX - b.minX, b.maxZ - b.minZ);
      const by = new Map(); for (const q of s.areas ?? []) by.set(q.place, by.get(q.place) || q.ok); // a building is green when any of its rooms takes your clothes
      for (const f of plan.footprints ?? []) { const k2 = f.lot.replace(/_lot$/, ''); if (!by.has(k2)) continue; x.fillStyle = by.get(k2) ? C.areas.ok : C.areas.no; x.fillRect(f.rect[0], f.rect[1], f.rect[2] - f.rect[0], f.rect[3] - f.rect[1]); }
      x.restore(); x.save(); x.translate(c, c);
      const r = C.dotPx;
      for (const m of mapMarks(s)) {
        if (m.kind === 'me') continue;
        const p = mapPoint(me, yaw, m.x, m.z, C);
        x.save(); x.translate(p.x, p.y);
        if (m.kind === 'exit') { x.strokeStyle = C.exit; x.lineWidth = 1.4; x.beginPath(); x.moveTo(0, -r * 1.5); x.lineTo(r * 1.5, 0); x.lineTo(0, r * 1.5); x.lineTo(-r * 1.5, 0); x.closePath(); x.stroke(); }
        else if (m.kind === 'target' && m.down) { x.strokeStyle = C.down; x.lineWidth = 1.6; x.beginPath(); x.moveTo(-r, -r); x.lineTo(r, r); x.moveTo(r, -r); x.lineTo(-r, r); x.stroke(); }
        else { x.fillStyle = m.kind === 'target' ? C.target : m.freed ? C.freed : C.prisoner; x.strokeStyle = 'rgba(0,0,0,.5)'; x.beginPath(); x.arc(0, 0, r, 0, Math.PI * 2); x.fill(); x.stroke(); }
        x.restore();
      }
      // you: always at the centre; the arrow turns with your heading against the camera's
      x.rotate(yaw - me.heading); x.fillStyle = C.me; x.beginPath(); x.moveTo(0, r * 1.6); x.lineTo(r, -r); x.lineTo(-r, -r); x.closePath(); x.fill();
      x.rotate(-(yaw - me.heading));
      const n = northPoint(yaw, C); x.font = `700 ${C.north.fontPx}px -apple-system, system-ui, sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = C.north.color; x.fillText(C.north.text, n.x, n.y);
      x.restore();
      x.strokeStyle = C.edge; x.lineWidth = 1; x.beginPath(); x.arc(c, c, c - 0.5, 0, Math.PI * 2); x.stroke();
    },
  };
}

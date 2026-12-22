// The end report under the score: your path over the town's map with where you were spotted, took someone down or fired,
// the challenges (new ones marked), and the ways in they open. What you have done is kept on this phone (localStorage,
// read defensively); the chosen way in is used by the next run.
import DAY from '../../data/day.json' with { type: 'json' };

export const REPORT = {
  key: 'undercover.challenges.v1', startKey: 'undercover.start.v1', mapPx: 150,
  marks: { spotted: { color: '#f2d04a', label: 'spotted' }, takedown: { color: '#7ab8ff', label: 'takedown' }, shot: { color: '#ff7a5a', label: 'shot' }, lockdown: { color: '#e23a2a', label: 'lockdown' } },
  path: '#fff6e0', title: 'Challenges', mapTitle: 'Your way through town', startTitle: 'Start next time from', lockedLabel: (n) => `${n} challenges`, newLabel: 'new',
};
const store = () => { try { return globalThis.localStorage ?? null; } catch { return null; } };
/** The challenge ids done on this phone; anything unreadable counts as none. */
export function readDone(s = store(), C = REPORT) { try { const v = JSON.parse(s?.getItem(C.key) ?? '[]'); return new Set(Array.isArray(v) ? v.filter((x) => typeof x === 'string') : []); } catch { return new Set(); } }
/** Add a run's finished challenges: { done: Set, fresh: [ids new this run] }. */
export function mergeDone(done, challenges) { const all = new Set(done), fresh = []; for (const c of challenges ?? []) if (c.done && !all.has(c.id)) { all.add(c.id); fresh.push(c.id); } return { done: all, fresh }; }
/** The ways in, with whether each is open. */
export function startsFor(done, starts = DAY.starts) { return starts.map((s) => ({ ...s, open: done.size >= s.need })); }
/** The way in chosen for this run: null for the wall (the usual start), or one that is open. */
export function startChoice(s = store(), C = REPORT) { try { const id = s?.getItem(C.startKey); const q = startsFor(readDone(s, C)).find((x) => x.id === id); return q?.open && q.need > 0 ? q.id : null; } catch { return null; } }

const css = `
#hud-end .rep h3{margin:12px 0 5px;font:600 12px -apple-system,sans-serif;text-transform:uppercase;letter-spacing:1px;opacity:.8}
#hud-end .rep canvas{display:block;margin:0 auto;border-radius:10px;background:#2a1d14}
#hud-end .rep .key{display:flex;gap:10px;flex-wrap:wrap;justify-content:center;font-size:11px;margin-top:5px;opacity:.9}#hud-end .rep .key i{display:inline-block;width:8px;height:8px;border-radius:50%;margin-right:4px}
#hud-end .rep .ch{font-size:13px;line-height:1.35;display:flex;gap:7px;margin:4px 0}#hud-end .rep .ch.no{opacity:.6}#hud-end .rep .ch b{color:#f2d04a;font-weight:700}
#hud-end .rep .starts{display:flex;flex-direction:column;gap:6px}#hud-end .rep .starts button{margin:0;padding:9px 10px;font:600 13px -apple-system,sans-serif;text-align:left;background:transparent;border:1px solid #c9a74a;color:#f6ead0}
#hud-end .rep .starts button.on{background:#c9a74a;color:#2a1d14}#hud-end .rep .starts button[disabled]{opacity:.45}
`;
export function createReport(host, { town }, C = REPORT) {
  const style = document.createElement('style'); style.textContent = css; document.head.appendChild(style); let shown = false;
  function map(over) {
    const b = town.view.bounds, w = C.mapPx, k = w / (b.maxX - b.minX), h = Math.round((b.maxZ - b.minZ) * k), dpr = Math.min(2, devicePixelRatio || 1), cv = document.createElement('canvas'); cv.width = w * dpr; cv.height = h * dpr; cv.style.width = `${w}px`; cv.style.height = `${h}px`;
    const x = cv.getContext('2d'); if (!x) return cv; x.scale(dpr, dpr); const X = (v) => (v - b.minX) * k, Z = (v) => (v - b.minZ) * k, box = (r, c) => { x.fillStyle = c; x.fillRect(X(r[0]), Z(r[1]), (r[2] - r[0]) * k, (r[3] - r[1]) * k); };
    for (const r of town.view.roads) box(r, 'rgba(255,240,210,.16)'); for (const f of town.view.footprints) box(f.rect, 'rgba(255,240,210,.28)');
    const P = over.report?.path ?? []; x.strokeStyle = C.path; x.lineWidth = 1.6; x.lineJoin = 'round'; x.beginPath(); P.forEach(([px, pz], i) => (i && Math.hypot(px - P[i - 1][0], pz - P[i - 1][1]) < 20 ? x.lineTo(X(px), Z(pz)) : x.moveTo(X(px), Z(pz)))); x.stroke();
    for (const m of over.report?.marks ?? []) { x.fillStyle = C.marks[m.kind]?.color ?? '#fff'; x.strokeStyle = '#1d140d'; x.lineWidth = 1; x.beginPath(); x.arc(X(m.x), Z(m.z), 3.2, 0, 7); x.fill(); x.stroke(); }
    return cv;
  }
  return {
    update(s) {
      if (!s.over || shown) return; const card = host.querySelector('#hud-end .card'); if (!card) return; shown = true;
      const { done, fresh } = mergeDone(readDone(), s.over.challenges); try { store()?.setItem(C.key, JSON.stringify([...done])); } catch { /* private mode */ }
      const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; }, root = el('div', 'rep');
      root.append(el('h3', '', C.mapTitle), map(s.over)); const key = el('div', 'key'), kinds = new Set((s.over.report?.marks ?? []).map((m) => m.kind)); for (const k of kinds) { const q = C.marks[k]; if (!q) continue; const e = el('span', '', q.label), i = el('i'); i.style.background = q.color; e.prepend(i); key.append(e); } root.append(key);
      root.append(el('h3', '', `${C.title} (${done.size} of ${s.over.challenges.length})`)); for (const c of s.over.challenges) { const got = done.has(c.id), e = el('div', `ch${got ? '' : ' no'}`); e.append(el('span', '', got ? '✓' : '○'), el('span', '', c.label)); if (fresh.includes(c.id)) e.append(el('b', '', C.newLabel)); root.append(e); }
      root.append(el('h3', '', C.startTitle)); const row = el('div', 'starts'), list = startsFor(done); let pick = startChoice() ?? 'wall';
      const draw = () => row.replaceChildren(...list.map((q) => { const b = el('button', q.id === pick ? 'on' : '', q.open ? q.label : `${q.label} (${C.lockedLabel(q.need)})`); b.disabled = !q.open; b.onclick = () => { pick = q.id; try { store()?.setItem(C.startKey, q.id); } catch { /* private mode */ } draw(); }; return b; })); draw(); root.append(row);
      card.insertBefore(root, card.querySelector(':scope > button'));
    },
  };
}

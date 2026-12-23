// The title screen (J, 2026-12-23: the start hung at 92% for ten seconds, then lagged for eight): everything the first minutes need is made ready behind it,
// a little at a time so the page never freezes, and then you tap to start. It is plain HTML from src/page/index.html, there before any script has run.
export const TITLE = {
  // how much of the bar each stage is: [name, share, what it says]
  stages: [['people', 0.3, 'Dressing the guards'], ['town', 0.1, 'Building the town'], ['looks', 0.35, 'Painting the town'], ['near', 0.25, 'Setting the scene']],
  sliceMs: 10, // most work done between two frames
  holdMs: 15000, // on a bad line the surroundings hold the start no longer than this; the rest comes in as you play
  nearFrameMs: 24, // how much of a frame the surroundings may take while nobody is playing
  ready: 'Tap to start',
};

/** Where the bar stands: a stage and how far through it (0..1) -> { k, text }. Pure. */
export function titleAt(stage, part, C = TITLE) { let k = 0; for (const [n, share, text] of C.stages) { if (n === stage) return { k: k + share * Math.min(1, Math.max(0, part)), text }; k += share; } return { k: 1, text: C.ready }; }

/** The screen itself. el: #loading. skip: no tap (tests, looking at one spot). */
export function createTitle(el, { skip = false, C = TITLE } = {}) {
  const bar = el.querySelector('.bar i'), line = el.querySelector('.line'); let best = 0;
  return {
    /** Never goes back. */
    at(stage, part) { const q = titleAt(stage, part, C); best = Math.max(best, q.k); if (bar) bar.style.transform = `scaleX(${best.toFixed(3)})`; const t = `${q.text}… ${Math.round(best * 100)}%`; if (line) line.textContent = t; else el.textContent = t; },
    /** Resolves when the player taps. */
    start() { if (skip) return Promise.resolve(); el.classList.add('ready'); if (line) line.textContent = C.ready; else el.textContent = C.ready; return new Promise((ok) => { const go = (e) => { if (e.type === 'keydown' && e.repeat) return; removeEventListener('pointerup', go); removeEventListener('keydown', go); ok(); }; addEventListener('pointerup', go); addEventListener('keydown', go); }); },
    done() { el.remove(); },
  };
}

/** Lets the page breathe: await breathe() between steps; it only waits for a frame when the slice is used up. */
export function createBreather(ms = TITLE.sliceMs, frame = (f) => requestAnimationFrame(f), now = () => performance.now()) { let t0 = now(); return () => (now() - t0 < ms ? null : new Promise((ok) => frame(() => { t0 = now(); ok(); }))); }

/** One object for each material and way of drawing it: what the shaders have to be made for. Pure. */
export function looksOf(root) {
  const by = new Map(); root.traverse((o) => { if (!o.material || !(o.isMesh || o.isPoints || o.isLine || o.isSprite)) return; const g = o.geometry?.attributes ?? {}; for (const m of Array.isArray(o.material) ? o.material : [o.material]) { const k = [m.uuid, !!o.isSkinnedMesh, !!o.isInstancedMesh, !!o.instanceColor, !!g.color, !!g.tangent, !!g.uv1, o.receiveShadow, Object.keys(o.geometry?.morphAttributes ?? {}).length].join(); if (!by.has(k)) by.set(k, o); } }); return [...new Set(by.values())];
}

/**
 * Make every shader the scene needs, without a freeze: asked for a few at a time, then taken up one by one as the driver has them. on(k): how far, 0..1.
 * show: groups hidden now that play shows at a moment's notice.
 */
export async function makeLooks({ renderer, scene, camera, show = [], on = () => {}, breathe = createBreather(), wait = (f) => setTimeout(f, 30), lot = 6 }) {
  const hid = []; for (const g of show) g.traverse((o) => { if (!o.visible) { hid.push(o); o.visible = true; } }); const list = looksOf(scene); for (const o of hid) o.visible = false;
  for (let i = 0; i < list.length; i += lot) { const kids = []; for (const o of list.slice(i, i + lot)) { kids.push([o, o.children]); o.children = []; } try { for (const [o] of kids) renderer.compile(o, camera, scene); } finally { for (const [o, c] of kids) o.children = c; } on(0.2 * (i / list.length)); await breathe(); }
  const all = renderer.info.programs, open = new Set(all); let n = 0; while (open.size) { let took = false; for (const p of open) if (p.isReady()) { p.getUniforms(); p.getAttributes(); open.delete(p); took = true; on(0.2 + 0.8 * (++n / (n + open.size))); await breathe(); } if (!took) await new Promise((ok) => wait(ok)); }
  return n;
}

/** How much of what is wanted from here is built: { k: 0..1, done }. S: stream.js. Pure. */
export function nearReady(S) { let want = 0, have = 0; for (const it of S.items.values()) if (it.want >= 0) { want++; const s = it.st[it.want]; if (s.state === 'built' || s.after > 0 && s.state === 'idle' && s.tries) have++; } return { k: want ? have / want : 1, done: S.settled() }; }

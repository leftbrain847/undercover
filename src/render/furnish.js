// Asking the furniture worker for a room, and turning its answer into geometry. Without a worker (the one-file page, or it fails) ask() resolves null and the page draws the
// furniture itself, a piece at a time (fine_rooms.js).
/** A pen's slots as typed arrays, and the buffers to hand over: { shapes: { slot: { position, normal, uv, color, index } }, move }. */
export function packShapes(pen) {
  const shapes = {}, move = []; for (const [k, G] of Object.entries(pen.S)) { const s = { position: new Float32Array(G.p), normal: new Float32Array(G.n), uv: new Float32Array(G.u), color: new Float32Array(G.c), index: G.p.length / 3 > 65535 ? new Uint32Array(G.i) : new Uint16Array(G.i) }; shapes[k] = s; move.push(...Object.values(s).map((a) => a.buffer)); } return { shapes, move };
}
export function shapeOf(THREE, s) { if (!s) return null; const g = new THREE.BufferGeometry(); for (const [n, z] of [['position', 3], ['normal', 3], ['uv', 2], ['color', 3]]) g.setAttribute(n, new THREE.BufferAttribute(s[n], z)); g.setIndex(new THREE.BufferAttribute(s.index, 1)); return g; }

export function createFurnisher(make) {
  let worker = null, dead = !make, n = 0; const open = new Map(), stop = () => { dead = true; for (const f of open.values()) f(null); open.clear(); };
  return {
    get alive() { return !dead; },
    /** q: { kind, variant, seed, dress, room: { furniture, size } }. Resolves { slot: arrays }, or null when the page has to do it. */
    ask(q) {
      if (dead) return Promise.resolve(null); if (!worker) { try { worker = make(); worker.onmessage = ({ data: m }) => { const f = open.get(m.id); open.delete(m.id); f?.(m.error ? null : m.shapes); }; worker.onerror = stop; } catch { stop(); return Promise.resolve(null); } }
      return new Promise((ok) => { open.set(++n, ok); worker.postMessage({ ...q, id: n }); });
    },
  };
}

// WebGPU takes eight vertex buffers at most, and the sewn clothes have eleven attributes: some that are only read by their shader are laid into one buffer
// together. Their tangent also gets the name three.js knows, so it is carried along by the bones with everything else.
import { InterleavedBuffer, InterleavedBufferAttribute } from 'three/webgpu';

export const TOGETHER = [['gshape0', 'gshape1', 'gshape2'], ['gslot', 'gfold', 'gaux'], ['uv', 'jointAt']]; // which attributes share a buffer, on a mesh with `gtan` or `gslot`
const done = new WeakSet(), shared = new WeakMap();

/** The same numbers in one array, a vertex after the other: [ax, ay, bx, ax, ay, bx, ..]. sizes: numbers a vertex in each. Pure. */
export function weave(arrays, sizes) { const n = arrays[0].length / sizes[0], k = sizes.reduce((a, b) => a + b), out = new arrays[0].constructor(n * k); let at = 0; arrays.forEach((a, j) => { const s = sizes[j]; for (let i = 0; i < n; i++) for (let c = 0; c < s; c++) out[i * k + at + c] = a[i * s + c]; at += s; }); return out; }

export function fitGeometry(geometry) {
  if (done.has(geometry)) return; done.add(geometry); const A = geometry.attributes; if (!A.gtan && !A.gslot) return;
  if (A.gtan && !A.tangent) geometry.setAttribute('tangent', A.gtan);
  for (const names of TOGETHER) {
    const list = names.map((n) => A[n]); if (list.some((a) => !a || a.isInterleavedBufferAttribute || a.array.constructor !== list[0].array.constructor || a.normalized !== list[0].normalized || a.count !== list[0].count)) continue;
    let made = shared.get(list[0]); if (!made || made.of[1] !== list[1]) { const sizes = list.map((a) => a.itemSize), b = new InterleavedBuffer(weave(list.map((a) => a.array), sizes), sizes.reduce((p, q) => p + q)); let at = 0; made = { of: list, out: list.map((a, i) => { const q = new InterleavedBufferAttribute(b, sizes[i], at, a.normalized); at += sizes[i]; return q; }) }; shared.set(list[0], made); }
    names.forEach((n, i) => geometry.setAttribute(n, made.out[i]));
  }
}

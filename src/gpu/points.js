// WebGPU draws a point one pixel wide, whatever size it asks for. So a cloud of points is hidden and drawn as small squares that face you, one instance each,
// from the same buffers: what moves the points moves these.
import { Mesh, InstancedBufferGeometry, InstancedBufferAttribute, BufferAttribute, Layers } from 'three/webgpu';

const QUAD = new Float32Array([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0]), nowhere = new Layers(); nowhere.disableAll();
const seen = new WeakSet(); let due = 0;

/** An attribute read once a square instead of once a corner: the same array, so it follows its source. */
function each(a) { const b = new InstancedBufferAttribute(a.array, a.itemSize, a.normalized); b.usage = a.usage; Object.defineProperty(b, 'version', { get: () => a.version, set() {} }); return b; }

export function quadsOf(points) {
  const src = points.geometry, g = new InstancedBufferGeometry(); g.setAttribute('position', new BufferAttribute(QUAD, 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
  for (const [k, a] of Object.entries(src.attributes)) g.setAttribute(k === 'position' ? 'center' : k, each(a)); g.boundingSphere = src.boundingSphere;
  const m = new Mesh(g, points.material); m.name = `${points.name}_quads`; m.frustumCulled = false; m.renderOrder = points.renderOrder; m.userData.quads = true;
  m.onBeforeRender = (...a) => { const n = src.attributes.position.count - src.drawRange.start; g.instanceCount = Math.min(n, src.drawRange.count); points.onBeforeRender(...a); };
  return m;
}

/** Every new cloud under an object gets its squares. */
export function quadsUnder(object) {
  const list = []; object.traverse((o) => { if (o.isPoints && !seen.has(o)) list.push(o); });
  for (const p of list) { seen.add(p); if (!p.geometry.attributes.position) continue; p.layers.mask = nowhere.mask; p.add(quadsOf(p)); }
}
/** Looks through the scene now and then for those nobody announced. */
export function asQuads(scene, everyFrames = 20) { if (due++ % everyFrames === 0) quadsUnder(scene); }

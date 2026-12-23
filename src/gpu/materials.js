// The game's materials, as WebGPU node materials. Nothing in the scene changes: three.js asks here for the node version of a material the first time a mesh
// wears it, and one version serves every material that differs only in its numbers. The hand-written looks are put on as ports (registry.js, ports/).
import { positionLocal, positionWorld, uniform, vec4 } from 'three/tsl';
import { NodeMaterial, NodeMaterialObserver, RenderObjectRefreshType, StandardNodeLibrary, Vector4 } from 'three/webgpu';
import { kindsOf } from './registry.js';
import { live, valuesOf } from './values.js';
import { PORTS } from './ports/index.js';
import { jointSkinning } from './joints.js';

/** Sends a mesh's numbers to the GPU at every draw. */
class FullRefresh extends NodeMaterialObserver { needsRefresh(o, f) { super.needsRefresh(o, f); return RenderObjectRefreshType.FULL; } }

/** Looks whose own numbers never change once made: three.js sees everything else that can (a picture, a colour), so they are only sent again when something did. */
const STILL = new Set(['weather', 'props']);

const far = new Vector4(0, 1, 0, 1e6);
/** The planes that cut a room's near wall away (rooms.js view): WebGPU has no planes on a material, so each is a test in the shader. */
function cut(m, material) {
  const planes = material.clippingPlanes; if (!planes?.length) return;
  const own = planes.map((_, i) => { const v = new Vector4(); return uniform(v).onObjectUpdate(({ material: q }) => { const p = q.clippingPlanes?.[i]; return p ? v.set(p.normal.x, p.normal.y, p.normal.z, p.constant) : v.copy(far); }); });
  const color = m.setupDiffuseColor; m.setupDiffuseColor = function (b) { for (const p of own) positionWorld.dot(p.xyz).add(p.w).lessThan(0).discard(); color.call(this, b); };
}

export class GameLibrary extends StandardNodeLibrary {
  constructor(renderer, output) { super(); this.renderer = renderer; this.output = output; this.made = new Map(); this.unported = new Set(); }
  fromMaterial(material) {
    if (material.isNodeMaterial) return material;
    const shader = !!material.isShaderMaterial, uniforms = live(material, this.renderer), kinds = kindsOf(uniforms, material.customProgramCacheKey(), shader, material.isPointsMaterial), ports = kinds.map((k) => PORTS[k]).filter(Boolean);
    if (kinds.length !== ports.length) this.unported.add(kinds.filter((k) => !PORTS[k]).join() + ' ' + material.name);
    let m = null; if (shader) { m = new NodeMaterial(); for (const k of ['side', 'transparent', 'blending', 'depthWrite', 'depthTest', 'opacity', 'alphaTest', 'fog', 'premultipliedAlpha', 'forceSinglePass']) m[k] = material[k]; m.lights = false; if (!ports.length) m.colorNode = vec4(0); }
    else if (material.isPointsMaterial) { m = new NodeMaterial(); for (const k in material) m[k] = material[k]; }
    else m = super.fromMaterial(material); if (!m) return null;
    this.made.set(kinds.join('+') || material.type, (this.made.get(kinds.join('+') || material.type) ?? 0) + 1);
    this.output.finish(m, { tone: material.toneMapped !== false && !shader, screen: true, fog: material.fog !== false });
    cut(m, material);
    if (kinds.some((k) => !STILL.has(k)) || material.clippingPlanes?.length) m.setupObserver = (b) => new FullRefresh(b); // its numbers can change without three.js seeing it
    const place = m.setupPosition; m.setupPosition = function (b) { // the bones the engine's way, then whatever else moves a corner
      const { object, geometry } = b; if (!object.isSkinnedMesh || !geometry.attributes.jointAt) return place.call(this, b); if (this.beforeBones) this.beforeBones(b);
      jointSkinning(object, geometry); if (this.afterBones) this.afterBones(b); return positionLocal; };
    const setup = m.setup; m.setup = function (builder) { const V = valuesOf(material, builder.geometry, (a) => builder.getTypeFromAttribute(a)); for (const p of ports) p(this, V, { builder, material, geometry: builder.geometry, object: builder.object }); setup.call(this, builder); };
    return m;
  }
}

// The renderer of the WebGPU page. The game asks for `new THREE.WebGLRenderer(...)` as always and gets this one, already started (boot.js): the few things the
// game says to a WebGL renderer that three's WebGPU renderer does not know are answered here, so the game's own files are the same for both.
import { WebGPURenderer, Group, NoToneMapping, LinearSRGBColorSpace, PCFShadowMap } from 'three/webgpu';
import { GameLibrary } from './materials.js';
import { createOutput } from './light_out.js';
import { fitGeometry } from './geometry.js';
import { live } from './values.js';
import { asQuads, quadsUnder } from './points.js';
import { setStarted } from './started.js';
import { PRIME } from '../../vendor/3d_engine/prime.js';
import { createGuard, backToNormal } from './stop.js';

export const GPU = { samples: 4, power: 'high-performance' };

const empty = (g) => !g.attributes.position?.count;

class Renderer extends WebGPURenderer {
  constructor(o) {
    super(o); this._getFallback = null; // no WebGPU: the page's own fallback (choose.js), not three's
    let tone = NoToneMapping; Object.defineProperty(this, 'toneMapping', { get: () => NoToneMapping, set: (v) => { tone = v; } }); Object.defineProperty(this, 'gameTone', { get: () => tone });
    this.outputColorSpace = LinearSRGBColorSpace; this.library = new GameLibrary(this, createOutput(this)); // each material ends in screen colours by itself (light_out.js)
    const jobs = []; Object.defineProperty(this.info, 'programs', { get: () => jobs }); this._jobs = jobs; // what is being made: title.js waits for each
    this._line = Promise.resolve(); this._bones = new WeakMap(); const renderer = this; this.shadowMap = { enabled: false, transmitted: false, type: PCFShadowMap, autoUpdate: true, needsUpdate: false }; this._suns = null;
    /** pictures.js: does the GPU have this texture, and which version of it */
    this.properties = { has: (t) => renderer._textures?.has(t) ?? false, get: (t) => { const q = renderer._textures.get(t); return { __webglTexture: q.initialized ? q : null, __version: q.version }; } };
    this.extensions = { has: () => false }; // pack_textures.js and the rest of what needs WebGL stay off
    this.guard = createGuard((why) => { this._isDeviceLost = true; backToNormal(why); });
    this.errors = []; this.onError = (e) => { this.errors.push(e.message); console.error(`WebGPU: ${e.message}`); this.guard.error(e); };
    this.onDeviceLost = (i) => this.guard.lost(`graphics lost (${i.reason ?? 'no reason'}): ${i.message}`);
  }
  /** fold_looks.js sets up the WebGL context: here there is nothing to set. */
  getContext() { const none = () => {}; return { getParameter: () => 1, vertexAttrib4f: none, isContextLost: () => this._isDeviceLost === true }; }
  renderObject(object, scene, camera, geometry, material, ...rest) {
    if (empty(geometry) || geometry.drawRange.count === 0 && this._compilationPromises === null) return; // nothing in it, or not now (a cone nobody casts)
    live(material, this); fitGeometry(geometry);
    if (object.isSkinnedMesh) { const n = object.skeleton.bones.length, had = this._bones.get(object); if (had !== n) { this._bones.set(object, n); if (had) object.dispatchEvent({ type: 'dispose' }); } } // on a skeleton of another size: its shader is made for the number of bones
    if (!scene.overrideMaterial) material.onBeforeRender?.(this, scene, camera, geometry, object, rest[0]);
    return super.renderObject(object, scene, camera, geometry, material, ...rest);
  }
  render(scene, camera) {
    if (this._isDeviceLost) return; const sm = this.shadowMap;
    if (scene.isScene && this.getRenderTarget() === null) {
      if (!this._suns) { this._suns = []; scene.traverse((o) => { if (o.isLight && o.castShadow) this._suns.push(o.shadow); }); }
      for (const s of this._suns) { s.autoUpdate = sm.autoUpdate; if (sm.needsUpdate) s.needsUpdate = true; } sm.needsUpdate = false; asQuads(scene);
    }
    try { return super.render(scene, camera); } catch (e) { this.guard.fail(e); throw e; }
  }
  /**
   * Make the shaders of everything under an object, whether or not it shows from here (WebGL's compile() does not look at that either). One call after another:
   * three.js keeps the state of only one at a time. A cloud of points gets its squares when its turn comes: title.js takes an object's children away while it calls. What is under the object is noted at once, since callers put things back as soon as this returns.
   */
  compileAsync(object, camera, scene = null) {
    const list = [], clouds = []; object.traverse((o) => { if (o.isPoints) clouds.push(o); else if (o.material && o.geometry && !empty(o.geometry)) list.push(o); }); object.updateWorldMatrix(true, true);
    const job = { done: false, isReady: () => job.done, getUniforms() {}, getAttributes() {} }, end = () => { job.done = true; this._jobs.splice(this._jobs.indexOf(job), 1); }; this._jobs.push(job);
    const p = this._line.then(async () => { for (const p of clouds) { quadsUnder(p); list.push(...p.children.filter((q) => q.userData.quads)); } await this._packFirst(list); return this._make(list, camera, scene); }); this._line = p.catch(() => {}); p.then(end, (e) => { end(); this.guard.fail(e); }); return p;
  }
  /** Making a shader here also sends its pictures, which WebGL leaves for later: so they are packed first, or they would go up whole and stay so. */
  async _packFirst(list) {
    if (!PRIME.pack) return; const found = new Set(), look = (v) => { if (v?.isTexture) found.add(v); else if (Array.isArray(v)) v.forEach(look); };
    for (const o of list) for (const m of [o.material].flat()) if (m) { for (const k in m) if (m[k]?.isTexture) look(m[k]); for (const u of Object.values(live(m, this) ?? {})) look(u?.value); }
    for (const t of found) await PRIME.pack(t);
  }
  _make(list, camera, scene) {
    const lot = new Group(), was = list.map((o) => [o, o.children, o.visible, o.frustumCulled, o.layers.mask]); lot.matrixWorldAutoUpdate = false; lot.children = list;
    for (const o of list) { o.children = []; o.visible = true; o.frustumCulled = false; o.layers.mask = camera.layers.mask; }
    try { return super.compileAsync(lot, camera, scene); } finally { for (const [o, c, v, f, l] of was) { o.children = c; o.visible = v; o.frustumCulled = f; o.layers.mask = l; } }
  }
  get pipelines() { return this._pipelines?.caches.size ?? 0; }
}

/** Start the graphics; throws when there is none. */
export async function startRenderer(canvas) {
  if (!navigator.gpu || !await navigator.gpu.requestAdapter({ powerPreference: GPU.power })) throw new Error('no graphics adapter');
  const r = new Renderer({ canvas, alpha: false, antialias: true, samples: GPU.samples, powerPreference: GPU.power }); await r.init(); setStarted(r);
  r.backend.device.lost.then((i) => r.guard.lost(`graphics lost (${i.reason}): ${i.message}`)); // three.js keeps the reason 'destroyed' to itself, which is what Chrome gives when its graphics process died; nothing here ever ends the device
  const N = r._nodes; N.getForRenderAsync = (o) => Promise.resolve(N.getForRender(o)); const write = N.getForRender; r.written = { n: 0, ms: 0 }; N.getForRender = function (o, f) { const t = performance.now(), had = N.nodeBuilderCache.size, q = write.call(this, o, f); if (N.nodeBuilderCache.size !== had) { r.written.n++; r.written.ms += performance.now() - t; } return q; }; // a shader is written in one go: three.js's own pauses let a frame in between, which changes the pictures it is looking at
  const B = r.backend, send = B.updateTexture; B.updateTexture = function (t, o) { if (t.userData.packed) return r.fillPacked(t, B.get(t).texture); const f = t.flipY, bitmap = typeof ImageBitmap !== 'undefined' && t.image instanceof ImageBitmap; if (bitmap) t.flipY = false; try { return send.call(this, t, o); } finally { t.flipY = f; } }; // WebGL never turns an ImageBitmap over, whatever flipY says: the game's pictures are laid out for that
  return r;
}

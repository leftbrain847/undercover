// The engine's pack_textures.js for WebGPU: pictures kept in the phone's own format (ASTC, a byte a dot instead of four), packed on the graphics chip as they
// arrive. The same block encoder, as a compute shader that writes a buffer, which is then copied into the picture. The WebGPU build reads this file wherever
// the game asks for the engine's (scripts/build.mjs), so the game's own files are the same. What may be packed, and in which sizes, is the engine's own answer.
import { RGBAFormat, RGBA_ASTC_4x4_Format, SRGBColorSpace } from 'three/webgpu';
import { PACK, packable as mayPack, packPlan } from '../../vendor/3d_engine/pack_textures.js?own';
import { ENCODE, SHRINK } from './pack_shader.js';

export { PACK, packPlan };
export const GPU_PACK = { feature: 'texture-compression-astc', rowBytes: 256, group: 8 }; // a copied row starts at a multiple of 256 bytes; blocks to a side of a workgroup

/** WebGPU takes a packed picture only if both sides are whole blocks. Pure. */
export const packable = (t, C = PACK) => mayPack(t, C) && t.image.width % 4 === 0 && t.image.height % 4 === 0;

/** Where each size of a picture lies in the buffer: packPlan's with { at, stride } in bytes. Pure. */
export function layout(w, h, mips = true, G = GPU_PACK) { let at = 0; const list = packPlan(w, h, mips).map((l) => { const stride = Math.ceil((l.bw * 16) / G.rowBytes) * G.rowBytes, q = { ...l, at, stride }; at += stride * l.bh; return q; }); return { list, bytes: at }; }

export function createPacker(renderer, C = PACK) {
  const device = renderer.backend.device, on = !!device?.features.has(GPU_PACK.feature), shared = new WeakMap(), all = new Set(), stats = { packed: 0, saved: 0 }; let line = Promise.resolve(), encode = null, shrink = null;
  const pipe = (code) => device.createComputePipelineAsync({ layout: 'auto', compute: { module: device.createShaderModule({ code }), entryPoint: 'main' } });
  /** a picture -> { list, buffer }: every size of it packed, on the GPU */
  async function blocks(t) {
    encode ??= pipe(ENCODE); shrink ??= pipe(SHRINK); const [E, S] = await Promise.all([encode, shrink]), im = t.image, w = im.width, h = im.height, { list, bytes } = layout(w, h, t.generateMipmaps), srgb = t.colorSpace === SRGBColorSpace ? 1 : 0;
    const U = GPUTextureUsage, B = GPUBufferUsage, plain = device.createTexture({ size: [w, h], mipLevelCount: list.length, format: 'rgba8unorm', usage: U.TEXTURE_BINDING | U.COPY_DST | U.RENDER_ATTACHMENT | U.STORAGE_BINDING }), buffer = device.createBuffer({ size: bytes, usage: B.STORAGE | B.COPY_SRC }), numbers = device.createBuffer({ size: 256 * list.length, usage: B.UNIFORM | B.COPY_DST });
    const flipY = t.flipY && !(typeof ImageBitmap !== 'undefined' && im instanceof ImageBitmap); // as WebGL: an ImageBitmap is never turned over (renderer.js)
    device.queue.copyExternalImageToTexture({ source: im, flipY }, { texture: plain, premultipliedAlpha: t.premultiplyAlpha }, [w, h]);
    list.forEach((l, i) => device.queue.writeBuffer(numbers, i * 256, new Uint32Array([l.w, l.h, l.bw, l.bh, l.at / 4, l.stride / 4, srgb, 0])));
    const e = device.createCommandEncoder(), p = e.beginComputePass(), view = (i) => plain.createView({ baseMipLevel: i, mipLevelCount: 1 }), num = (i) => ({ buffer: numbers, offset: i * 256, size: 32 }), run = (P, list0, x, y) => { p.setPipeline(P); p.setBindGroup(0, device.createBindGroup({ layout: P.getBindGroupLayout(0), entries: list0.map((resource, binding) => ({ binding, resource })) })); p.dispatchWorkgroups(Math.ceil(x / GPU_PACK.group), Math.ceil(y / GPU_PACK.group)); };
    for (let i = 1; i < list.length; i++) run(S, [view(i - 1), view(i), num(i)], list[i].w, list[i].h);
    list.forEach((l, i) => run(E, [view(i), { buffer }, num(i)], l.bw, l.bh)); p.end(); device.queue.submit([e.finish()]); plain.destroy(); numbers.destroy(); await device.queue.onSubmittedWorkDone(); // one at a time: the unpacked picture is gone before the next one comes
    return { list, buffer };
  }
  /** Called by the renderer in place of sending the picture (renderer.js). */
  function fill(t, texture) {
    const q = t.userData.packed?.from; if (!q) return; const e = device.createCommandEncoder(); q.list.forEach((l, mipLevel) => e.copyBufferToTexture({ buffer: q.buffer, offset: l.at, bytesPerRow: l.stride, rowsPerImage: l.bh }, { texture, mipLevel }, [l.bw * 4, l.bh * 4])); device.queue.submit([e.finish()]);
  }
  /** Pack a texture in place and send it. Copies that share its picture are packed once. -> true when it was packed (false: it is not one for this, and it is as it was). */
  function pack(t) {
    if (t?.userData?.packed) return Promise.resolve(true); if (!on || !packable(t, C)) return Promise.resolve(false);
    const job = line.then(async () => {
      if (t.userData.packed) return true; if (!packable(t, C)) return false; const src = t.source, key = `${t.colorSpace}|${t.flipY}|${t.premultiplyAlpha}|${t.generateMipmaps}`, had = shared.get(src)?.get(key); let q = had;
      if (!q) { q = await blocks(t); if (!shared.has(src)) shared.set(src, new Map()); shared.get(src).set(key, q); setTimeout(() => { shared.get(src)?.delete(key); q.buffer.destroy(); }, C.shareMs); }
      if (!packable(t, C)) return false; t.dispose(); // what was sent of it before, if it was
      t.isCompressedTexture = true; t.mipmaps = q.list.map((l) => ({ width: l.w, height: l.h, data: null })); t.format = RGBA_ASTC_4x4_Format; t.generateMipmaps = false; t.userData.packed = { key, from: q }; t.needsUpdate = true;
      try { renderer.initTexture(t); } finally { t.userData.packed.from = null; }
      all.add(t); const gone = () => { all.delete(t); t.removeEventListener('dispose', gone); }; t.addEventListener('dispose', gone); stats.packed++; stats.saved += q.list.reduce((n, l) => n + l.w * l.h * 4 - l.bw * l.bh * 16, 0); return true;
    });
    line = job.catch(() => {}); return job.catch((e) => { unpack(t); console.warn('texture stays unpacked', e); return false; });
  }
  /** Turn a packed texture back into an ordinary one that waits for its picture. */
  function unpack(t) { if (!t.userData.packed) return; all.delete(t); const mips = t.userData.packed.key.split('|')[3]; delete t.isCompressedTexture; delete t.userData.packed; t.mipmaps = []; t.format = RGBAFormat; t.generateMipmaps = mips === 'true'; }
  /** Every picture under an object, before it is first drawn. progress(k): how far, 0..1. breathe(): awaited between pictures. */
  async function packAll(root, { progress = () => {}, breathe = null } = {}) {
    if (!on) return 0; const found = new Set(), look = (v) => { if (v?.isTexture) found.add(v); else if (Array.isArray(v)) v.forEach(look); }; root.traverse((o) => { for (const m of [o.material].flat()) if (m) { for (const k in m) if (m[k]?.isTexture) look(m[k]); for (const u of Object.values(m.uniforms ?? {})) look(u?.value); } });
    const list = [...found].filter((t) => packable(t, C)); let n = 0; for (const [i, t] of list.entries()) { if (await pack(t)) n++; progress((i + 1) / list.length); await breathe?.(); } return n;
  }
  renderer.fillPacked = fill; return { on, pack, packAll, unpack, stats, all };
}

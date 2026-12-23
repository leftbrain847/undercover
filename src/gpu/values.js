// Reading a material's own numbers and pictures from a TSL graph. One graph serves every material of its kind, so nothing here may keep the value it was built
// with: each node asks the material being drawn. The live uniforms hang on the material itself (live), out of the way of its cache key and its clones.
import { uniform, uniformArray, uniformTexture, texture3D, buffer, int, attribute, vec4 } from 'three/tsl';
import { LinearFilter, NearestFilter, Texture, Vector3, Vector4 } from 'three/webgpu';
import { uniformsOf } from './registry.js';

const LIVE = Symbol('live uniforms'), FROM = Symbol('from which patch');

/** The material's live uniforms, found once and again when its patch changes. */
export function live(material, renderer = null) {
  const from = material.isShaderMaterial ? material.uniforms : material.onBeforeCompile;
  if (material[FROM] !== from) { const u = uniformsOf(material, renderer); for (const [k, v] of [[LIVE, u], [FROM, from]]) Object.defineProperty(material, k, { value: v, enumerable: false, configurable: true, writable: true }); }
  return material[LIVE];
}

const PACK_AGAIN = 120, packs = new WeakMap(); // draws between two looks at a material's lists
const lay = (out, v, i) => { if (typeof v === 'number') out[i] = v; else if (v.isColor) { out[i] = v.r; out[i + 1] = v.g; out[i + 2] = v.b; } else { out[i] = v.x; out[i + 1] = v.y; out[i + 2] = v.z ?? 0; out[i + 3] = v.w ?? 0; } };
/** A material's lists one after the other, four numbers to each entry. A material has one port with lists, so one set of names. */
export function packed(material, names) {
  let q = packs.get(material); if (q && q.left-- > 0) return q.out; const L = live(material); if (!q) packs.set(material, q = { out: new Float32Array(4 * names.reduce((s, k) => s + L[k].value.length, 0)) });
  q.left = PACK_AGAIN; let i = 0; for (const k of names) for (const v of L[k].value) { lay(q.out, v, i); i += 4; } return q.out;
}

const blank = new Texture();
/** A stand-in of one pixel is read as every other picture is, so the shader made for it serves the real one too. */
const soft = (t) => { if (t.magFilter === NearestFilter && t.image?.width === 1) t.magFilter = t.minFilter = LinearFilter; return t; };
/** The nodes for one build. m: the material it is built from; geometry: its mesh's. */
export function valuesOf(m, geometry, typeOf) {
  const made = new Map(), once = (k, make) => { if (!made.has(k)) made.set(k, make()); return made.get(k); };
  /** a number, vector, colour or matrix: get(material) -> value */
  const of = (type, get) => { const n = uniform(get(m), type); n.onObjectUpdate(({ material }) => get(material)); return n; };
  const pic = (get, three = false) => { const v = soft(get(m) ?? blank), n = three ? texture3D(v) : uniformTexture(v); if (three) n.mergeable = false; n.onObjectUpdate(({ material }) => soft(get(material) ?? blank)); return n; };
  return {
    of, pic, /** screen pixels to a CSS pixel */ ratio: () => once('ratio', () => uniform(1).onRenderUpdate(({ renderer }) => renderer.getPixelRatio())), has: (k) => !!live(m)[k],
    u: (k, type) => once(`u ${k}`, () => of(type, (q) => live(q)[k].value)),
    tex: (k) => once(`t ${k}`, () => pic((q) => live(q)[k].value)),
    tex3: (k) => once(`3 ${k}`, () => pic((q) => live(q)[k].value, true)),
    /** one picture out of a list of them */
    texAt: (k, i) => once(`t ${k} ${i}`, () => pic((q) => live(q)[k].value[i])),
    /** how many cells a 3D picture has each way */
    cells: (k) => once(`c ${k}`, () => { const v = new Vector3(), get = (q) => { const i = live(q)[k].value.image; return v.set(i.width, i.height, i.depth); }; return of('vec3', get); }),
    /** a list of vectors, colours or numbers */
    list: (k, type) => once(`l ${k}`, () => { const n = uniformArray(live(m)[k].value, type); n.onObjectUpdate(({ material }) => { n.array = live(material)[k].value; }); return n; }),
    /**
     * Several lists in one buffer (a shader may read twelve buffers, and each list would be one): { name: { at(i) } }, vec4 whatever they were. The lists of one
     * material hardly ever change, so they are laid out once and looked at again now and then.
     */
    pack: (names) => once(`p ${names}`, () => {
      const L = live(m), from = {}; let n = 0; for (const k of names) { from[k] = n; n += L[k].value.length; }
      const node = buffer(packed(m, names), 'vec4', n); node.onObjectUpdate(({ material }) => packed(material, names)); return Object.fromEntries(names.map((k) => [k, { at: (i) => node.element(int(i).add(from[k])) }]));
    }),
    /** a list of plain numbers four to a vector (joint angles) */
    fours: (k, count) => once(`f ${k}`, () => { const v = Array.from({ length: Math.ceil(count / 4) }, () => new Vector4()), n = uniformArray(v, 'vec4'); n.onObjectUpdate(({ material }) => { const a = live(material)[k].value; for (let i = 0; i < v.length; i++) v[i].fromArray(a, i * 4); }); return n; }),
    /** a vertex attribute as floats, whatever it is stored as; zero where the mesh has none */
    at: (k) => once(`a ${k}`, () => { const a = geometry.attributes[k]; if (!a) return vec4(0); const n = attribute(k, typeOf(a)); return a.itemSize === 1 ? n.toFloat() : a.itemSize === 2 ? n.toVec2() : a.itemSize === 3 ? n.toVec3() : n.toVec4(); }),
  };
}

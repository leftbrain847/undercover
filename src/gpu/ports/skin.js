// figures.js skinMaterial: the colour sharpened up close, pores fixed to the body and set by region, a softer shine.
import { Fn, dFdx, dFdy, float, fwidth, materialColor, materialNormal, materialRoughness, mix, positionGeometry, positionView, property, smoothstep, specularColor, specularColorBlended, specularF90, uv, varying, vec2, vec3, vec4, wgslFn } from 'three/tsl';
import { noise3, bump } from './noise.js';

/** a region's settings here: how deep its pores are, how large, how rough: the seven regions by weight, then the joints' own where the body bends */
const region = (R, k, a, b, total) => { const w = [a.x, a.y, a.z, a.w, b.x, b.y, b.z], sum = w.map((q, i) => q.mul(R[k].at(i).x)).reduce((p, q) => p.add(q)); return mix(total.greaterThan(0.01).select(sum.div(total.max(0.01)), float(k === 'skRRough' ? 0 : 1)), R[k].at(7).x, b.w.clamp(0, 1)); };
/** pores: how much a pit takes away or the fine grain adds; q: the place on the body in cells; l: how far the region's size is from the base, in doublings */
const pores = wgslFn(`fn skPores(q: vec3<f32>, fw: f32, size: f32, P: vec4<f32>, much: f32) -> vec2<f32> { let l = -log2(max(size, 0.05)); let k = floor(l); let t = l - k; let fade = 1.0 - smoothstep(0.35, 0.8, fw * exp2(l)); if (fade <= 0.0) { return vec2<f32>(0.0, much); }
  let q0 = q * exp2(k); let q1 = q0 * 2.0; let n = mix(gNoise(q0) * 0.65 + gNoise(q0 * 2.7 + 17.0) * 0.35, gNoise(q1) * 0.65 + gNoise(q1 * 2.7 + 17.0) * 0.35, t); let pit = smoothstep(P.y, P.y + 0.12, n); return vec2<f32>((P.z * (n - 0.5) - pit) * fade * much, (1.0 - fade) * much); }`, [noise3]);

export function skin(m, V, { material, geometry }) {
  const D = V.u('skDetail', 'vec4'), P = V.u('skPore2', 'vec4'), spec = V.u('skSpec', 'float'), far = V.u('skSpecK', 'vec2'), S = { pore: property('float', 'skPore'), far: property('float', 'skFar'), rough: property('float', 'skRough') }, base = m.colorNode ?? materialColor;
  const known = !!geometry.attributes.skRegA, R = V.pack(['skRAmt', 'skRSize', 'skRRough']), a = varying(V.at('skRegA')), b = varying(V.at('skRegB'));
  m.colorNode = Fn(() => {
    const c = vec4(base).toVar(), at = uv().toVar(), px = D.y, near = smoothstep(0.6, 1.6, fwidth(at).length().div(px)).oneMinus().toVar();
    if (material.map) { const map = V.pic((q) => q.map), s = (x, y) => map.sample(at.add(vec2(x, y).mul(px))).rgb, own = map.sample(at).rgb.toVar(), round = s(1, 0).add(s(-1, 0)).add(s(0, 1)).add(s(0, -1)).mul(0.25); c.rgb.mulAssign(own.add(own.sub(round).mul(D.x).mul(near)).max(0).div(own.max(1e-3))); }
    const total = a.x.add(a.y).add(a.z).add(a.w).add(b.x).add(b.y).add(b.z).toVar(), of = (k) => (known ? region(R, k, a, b, total) : float(k === 'skRRough' ? 0 : 1)), q = varying(positionGeometry).mul(D.w).toVar(), p = pores(q, fwidth(q).length(), of('skRSize'), P, of('skRAmt')).toVar();
    S.pore.assign(p.x); S.far.assign(p.y); S.rough.assign(of('skRRough')); c.rgb.mulAssign(p.x.negate().max(0).mul(D.z).mul(0.06).oneMinus()); return c;
  })();
  m.roughnessNode = materialRoughness.add(P.x.mul(S.pore)).add(S.rough).add(far.x.mul(S.far).mul(D.z)).clamp(0, 1);
  m.normalNode = Fn(() => { const h = S.pore.mul(D.z).mul(P.w).toVar(); return bump(materialNormal, dFdx(positionView), dFdy(positionView), vec2(dFdx(h), dFdy(h))); })();
  const own = m.setupSpecular; m.setupSpecular = function (x) { own.call(this, x); specularColor.mulAssign(spec); specularColorBlended.mulAssign(spec); specularF90.mulAssign(mix(1, spec, 0.5)); }; void vec3;
}

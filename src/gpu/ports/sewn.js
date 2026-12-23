// garments.js: clothes that are really cut and sewn. The folds of a bent joint, the sway, weave, patterns, badges, wear and dirt, as in its GLSL.
import { Fn, cameraProjectionMatrix, dFdx, dFdy, diffuseColor, faceDirection, frontFacing, float, int, mix, normalView, positionLocal, positionView, positionViewDirection, property, sampler, select, tangentLocal, transformNormalToView, uv, varying, vec3, vec4, wgslFn } from 'three/tsl';
import { GARMENTS } from '../../../vendor/3d_engine/garments.js';
import { noise2 } from './noise.js';

const N = GARMENTS.maxSheets, F = GARMENTS.folds, list = Array.from({ length: N }, (_, i) => i);
const sheet = wgslFn(`fn sSheet(g: i32, uv: vec2<f32>, dx: vec2<f32>, dy: vec2<f32>, ${list.map((i) => `t${i}: texture_2d<f32>, s${i}: sampler`).join(', ')}, none: vec4<f32>) -> vec4<f32> {
  if (uv.x < -0.4) { return none; } ${list.map((i) => `if (g == ${i}) { return textureSampleGrad(t${i}, s${i}, uv, dx, dy); }`).join(' ')} return none; }`);
/** camouflage, stripes down the cloth, bands across it or a check: P: pattern, size, share, depth */
const pattern = wgslFn(`fn sPattern(P: vec4<f32>, m: vec2<f32>, fw0: vec2<f32>, c0: vec3<f32>, c2: vec3<f32>, fade: f32) -> vec3<f32> {
  if (P.x > 3.5) { let q = m / P.y; let k1 = sNoise(q) * 0.65 + sNoise(q * 2.3) * 0.35; let k2 = sNoise(q + 17.3) * 0.65 + sNoise(q * 2.3 + 9.7) * 0.35; let c = mix(c0, c2, smoothstep(0.55, 0.6, k1)); return mix(c, vec3<f32>(0.03), smoothstep(0.63, 0.68, k2)); }
  if (P.x <= 0.5) { return c0; }
  let q = m / P.y; let fw = max(fw0 / P.y, vec2<f32>(1e-4)); let t = abs(fract(q) - 0.5); var k = 1.0 - smoothstep(-0.5 * fw, 0.5 * fw, t - 0.5 * P.z); k = mix(k, vec2<f32>(P.z), smoothstep(vec2<f32>(0.4), vec2<f32>(1.0), fw));
  var s = (k.x + k.y) * 0.5; if (P.x < 1.5) { s = k.x; } else if (P.x < 2.5) { s = k.y; }
  s *= 1.0 - fade * (0.35 + 0.9 * smoothstep(0.3, 0.75, sNoise(m * 9.0) * 0.6 + sNoise(m * 31.0) * 0.4)); return mix(c0, c2, s); }`, [noise2]);
/** a badge, button row or number: its colour, and how much of it is here */
const mark = wgslFn(`fn sMark(on: bool, m: vec2<f32>, k: vec4<f32>, r: vec4<f32>, fade: f32, dx: vec2<f32>, dy: vec2<f32>, tex: texture_2d<f32>, smp: sampler) -> vec4<f32> {
  if (!on) { return vec4<f32>(0.0); } let t = (m - k.xy) / k.zw + 0.5; if (t.x < 0.0 || t.x > 1.0 || t.y < 0.0 || t.y > 1.0) { return vec4<f32>(0.0); }
  let q = textureSampleGrad(tex, smp, mix(r.xy, r.zw, t), dx / k.zw * (r.zw - r.xy), dy / k.zw * (r.zw - r.xy)); return vec4<f32>(q.rgb, q.a * (1.0 - fade * smoothstep(0.3, 0.85, sNoise(m * 420.0) * 0.35 + sNoise(m * 45.0) * 0.65))); }`, [noise2]);
const dirt = wgslFn(`fn sDirt(c: vec3<f32>, m: vec2<f32>, shade: f32, much: f32) -> vec3<f32> { if (much <= 0.0) { return c; } let d = smoothstep(0.35, 0.8, sNoise(m * 7.0) * 0.6 + sNoise(m * 23.0) * 0.4) * 0.55 + (1.0 - shade) * 0.5; return mix(c, c * vec3<f32>(0.55, 0.46, 0.36), clamp(d * much, 0.0, 0.85)); }`, [noise2]);

export function sewn(m, V) {
  const U = V.pack(['sCol', 'sCol2', 'sWorn', 'sA', 'sB', 'sP', 'sIn', 'sSide', 'sMk', 'sMkC', 'sMkM']), part = V.at('gpart'), J = V.fours('sJoint', 12), sway = V.u('sSway', 'vec3');
  // ---- where the cloth is: a bent joint's shape before the bones, the sway after them
  const folds = Fn(() => { const by = vec3(0).toVar(), bent = float(0).toVar(); for (const k of ['gshape0', 'gshape1', 'gshape2']) { const s = V.at(k), q = s.w.mul(16).toVar(), i = int(q).clamp(0, 11).toVar(), d = J.element(i.div(4)).element(i.mod(4)).toVar(); by.addAssign(s.xyz.mul(d.mul(GARMENTS.range))); bent.addAssign(q.fract().sub(0.02).div(0.96).clamp(0, 1).mul(d.min(1))); } return vec4(by, bent.min(1)); });
  const shape = folds().toVar(); m.beforeBones = () => { positionLocal.addAssign(shape.xyz); }; m.afterBones = () => { positionLocal.addAssign(sway.mul(part.z.div(255))); };
  m.setupModelViewProjection = () => Fn(() => { const p = cameraProjectionMatrix.mul(vec4(positionView, 1)).toVar(), f = cameraProjectionMatrix.mul(vec4(positionView.xy, positionView.z.add(part.w.mul(0.001)), 1)).toVar(); return vec4(p.xy, select(f.w.greaterThan(0).and(p.w.greaterThan(0)), f.z.div(f.w).mul(p.w), p.z), p.w); })(); // a layer worn over another never shows through it
  const bentW = varying(shape.w), what = varying(part.xy).setInterpolation('flat', 'either'), tan = varying(vec4(transformNormalToView(tangentLocal), V.at('gtan').w));
  // ---- what it looks like
  const S = { n: property('vec3', 'sewnN'), ao: property('float', 'sewnAo'), rough: property('float', 'sewnRough'), metal: property('float', 'sewnMetal'), sheen: property('float', 'sewnSheen') }, look = Fn(() => {
    const L = int(what.x.add(0.5)).toVar(), G = int(what.y.add(0.5)).toVar(), at = uv().toVar(), dx = dFdx(at).toVar(), dy = dFdy(at).toVar(), pics = (k) => list.flatMap((i) => [V.texAt(k, i), sampler(V.texAt(k, i))]);
    const a = sheet(G, at, dx, dy, ...pics('sMap'), vec4(0.5, 0.5, 1, 1)).toVar(), b = sheet(G, at, dx, dy, ...pics('sBent'), vec4(0.5, 0.5, 0, 1)).toVar(), side = select(at.x.greaterThan(-0.4), U.sSide.at(G).x, float(1)).toVar();
    const A = U.sA.at(L).toVar(), B = U.sB.at(L).toVar(), P = U.sP.at(L).toVar(), In = U.sIn.at(L).toVar(), p = at.mul(side).toVar(), dxs = dx.mul(side).toVar(), dys = dy.mul(side).toVar();
    const n = mix(a.xy.mul(2).sub(1).mul(F.hang), b.xy.mul(2).sub(1).mul(F.bent), bentW).mul(P.w).toVar(), w = V.tex('sWeave').sample(p.div(A.y)).depth(int(A.x.add(0.5))).grad(dxs.div(A.y), dys.div(A.y)).toVar();
    S.n.assign(vec3(n.div(n.dot(n).oneMinus().max(0.05).sqrt()).add(w.xy.mul(2).sub(1).mul(A.z)), 1).normalize());
    const c = pattern(P, p, dxs.abs().add(dys.abs()), U.sCol.at(L).xyz, U.sCol2.at(L).xyz, In.y).toVar(), metal = B.y.toVar(), rough = A.w.toVar(), many = V.u('sMkN', 'int');
    for (let i = 0; i < GARMENTS.maxMarks; i++) { const q = U.sMkM.at(i), t = mark(int(i).lessThan(many).and(int(q.x.add(0.5)).equal(G)).and(at.x.greaterThanEqual(-0.4)), p, U.sMk.at(i), U.sMkC.at(i), q.w, dxs, dys, V.tex('sMarks'), sampler(V.tex('sMarks'))).toVar(); c.assign(mix(c, t.rgb, t.a)); metal.assign(mix(metal, q.y, t.a)); rough.assign(mix(rough, q.z, t.a)); }
    const worn = b.z; c.assign(mix(c, U.sWorn.at(L).xyz, worn.mul(B.z).clamp(0, 0.9))); c.mulAssign(w.z.sub(0.5).mul(0.7).add(1)); c.assign(dirt(c, p, a.z, B.w));
    S.ao.assign(mix(1, a.z, GARMENTS.shade.ao)); c.mulAssign(mix(1, S.ao, 0.45)); c.assign(select(frontFacing, c, c.mul(In.x)));
    S.rough.assign(rough.add(w.w.sub(0.5).mul(0.35)).sub(worn.mul(B.z).mul(0.06)).clamp(0.08, 1)); S.metal.assign(metal); S.sheen.assign(B.x); return vec4(c, 1);
  });
  m.colorNode = look(); m.roughnessNode = S.rough; m.metalnessNode = S.metal;
  m.normalNode = Fn(() => { const n = normalView.toVar(), T = tan.xyz.sub(n.mul(tan.xyz.dot(n))).normalize().toVar(), Bt = n.cross(T).mul(tan.w); return T.mul(S.n.x.mul(faceDirection)).add(Bt.mul(S.n.y)).add(n.mul(S.n.z)).normalize(); })();
  // a soft sheen where the cloth turns away, as bright as the light that is there
  const model = m.setupLightingModel; m.setupLightingModel = function (b) {
    const M = model.call(this, b), indirect = M.indirect, finish = M.finish; M.indirect = function (q) { indirect.call(this, q); q.context.reflectedLight.indirectDiffuse.mulAssign(S.ao); q.context.reflectedLight.indirectSpecular.mulAssign(S.ao); };
    M.finish = function (q) { finish.call(this, q); const nv = normalView.dot(positionViewDirection).clamp(0, 1); q.context.outgoingLight.addAssign(S.sheen.mul(nv.oneMinus().pow(3)).mul(diffuseColor.rgb.mul(0.5).add(0.04)).mul(S.ao).mul(q.context.reflectedLight.indirectDiffuse.div(diffuseColor.rgb.max(0.02)).add(0.25))); }; return M;
  };
}

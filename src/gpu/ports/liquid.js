// liquid.js: the fountain's water (and any other liquid: they differ by their numbers only), and the glow at its edge.
import { Fn, dFdx, dFdy, float, fwidth, materialColor, materialOpacity, mix, normalView, positionGeometry, positionView, positionViewDirection, property, sin, smoothstep, uv, varying, vec2, vec4, cameraProjectionMatrix } from 'three/tsl';
import { bump } from './noise.js';

export function liquid(m, V) {
  const f = (k) => V.u(k, 'float'), v2 = (k) => V.u(k, 'vec2'), v3 = (k) => V.u(k, 'vec3'), v4 = (k) => V.u(k, 'vec4'), col = (k) => V.u(k, 'color'), T = f('uTime'), noise = V.tex('uLiqNoise'), half = varying(V.at('liqHalf')), place = varying(positionGeometry.xz);
  const S = Object.fromEntries(['Mask', 'Heat', 'H', 'Det', 'Breath', 'Core', 'Fr'].map((k) => [k, property('float', `lq${k}`)])), rip = property('vec2', 'lqRip'), alpha = property('float', 'lqAlpha'), at = uv();
  m.colorNode = Fn(() => {
    const lq = at.mul(f('uRepeat')).toVar(), warp = v3('uWarp'), w = noise.sample(lq.mul(warp.x).add(v2('uWarpSpeed').mul(T))).toVar(), n = noise.sample(lq.add(vec2(w.g, w.a).sub(0.5).mul(warp.y)).add(v2('uFlow').mul(T))).toVar(), d = noise.sample(lq.mul(warp.z).add(v2('uDetailSpeed').mul(T))).toVar(), e = n.r;
    const K = v4('uCrack'), B = v4('uBreak'), C = v2('uChannel'), Sh = v4('uShape'), Em = v4('uEm'), Bu = v3('uBump'), P = v4('uPatAmt'), R = v4('uRipple'), D = v4('uDepth'), inv = f('uInvert'), step = f('uRipStep'), vary = f('uVariation'), grain = f('uGrain');
    const open = smoothstep(B.y, 1, sin(n.b.mul(6.2832).add(T.mul(B.x)))), wid = K.x.mul(sin(T.mul(K.z).add(w.a.mul(6.2832))).mul(K.y).add(1)).add(open.mul(B.w)).add(C.x.mul(smoothstep(C.y, 1, w.g))).max(fwidth(e).mul(K.w)).toVar(), molten = smoothstep(wid.mul(Sh.x), wid, e).oneMinus().toVar();
    S.Heat.assign(smoothstep(wid, wid.add(B.z), e).oneMinus()); S.Core.assign(smoothstep(0, wid.mul(Em.y), e).oneMinus()); S.Det.assign(d.a); S.Mask.assign(mix(molten.oneMinus(), molten, inv).mul(P.x).mul(mix(1, smoothstep(P.w, 1, d.a), P.z)));
    S.Breath.assign(sin(T.mul(Em.w).add(d.g.mul(Sh.w))).mul(Em.z).add(1)); S.H.assign(molten.oneMinus().mul(smoothstep(0, Bu.z, e)).mul(Bu.x).add(d.g.mul(Bu.y)));
    const rp = lq.mul(R.y).add(R.zw.mul(T)).toVar(), high = (x, y) => { const q = noise.sample(rp.add(vec2(x, y))); return q.g.add(q.a); }, h0 = high(float(0), float(0)).toVar(); rip.assign(vec2(high(step, float(0)).sub(h0), high(float(0), step).sub(h0)).mul(R.x.mul(R.y).mul(f('uRepeat')).div(step)));
    const ed = half.xy.sub(place.abs()), deep = D.x.mul(smoothstep(0, D.y, ed.x.min(ed.y))).toVar(), pat = col('uPatCol').mul(vary.mul(0.5).oneMinus().add(vary.mul(n.b))).mul(grain.oneMinus().add(grain.mul(2).mul(n.g)));
    alpha.assign(mix(materialOpacity, 1, deep.mul(D.z).add(S.Mask.mul(P.y)).clamp(0, 1))); return vec4(mix(mix(col('uBaseCol'), col('uDeepCol'), deep), pat, S.Mask), 1);
  })();
  const rough = v2('uRough'), fres = v2('uFresnel'), Sh = v4('uShape'), Em = v4('uEm'); m.roughnessNode = mix(rough.y, rough.x, S.Mask);
  m.normalNode = bump(normalView, dFdx(positionView), dFdy(positionView), vec2(dFdx(S.H).add(rip.dot(dFdx(at))), dFdy(S.H).add(rip.dot(dFdy(at)))));
  const facing = () => normalView.dot(positionViewDirection).abs().clamp(0, 1).oneMinus().pow(fres.y); void materialColor;
  m.opacityNode = mix(alpha, 1, fres.x.mul(facing()));
  m.emissiveNode = mix(col('uEmCol'), col('uHotCol'), S.Core.mul(Sh.y.add(Sh.z.mul(S.Det))).clamp(0, 1)).mul(S.Mask.oneMinus()).mul(Em.x).add(col('uHeatCol').mul(f('uHeatI')).mul(S.Heat).mul(S.Mask)).mul(S.Breath);
  const model = m.setupLightingModel; m.setupLightingModel = function (b) { const M = model.call(this, b), indirect = M.indirect; M.indirect = function (q) { indirect.call(this, q); q.context.reflectedLight.indirectSpecular.mulAssign(f('uReflect').mul(facing()).add(1)); }; return M; };
}

export function edge(m, V) {
  const E = V.u('uEdge', 'vec4'), T = V.u('uTime', 'float'); void cameraProjectionMatrix;
  m.colorNode = vec4(V.u('uColor', 'color'), E.x.mul(uv().x.clamp(0, 1).pow(E.y)).mul(sin(T.mul(E.w)).mul(E.z).add(1)));
}

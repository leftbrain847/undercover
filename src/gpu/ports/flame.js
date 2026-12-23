// flame.js: the body of a flame, the glow round it and the mouth it comes from, all one mesh.
import { Fn, If, abs, attribute, cameraProjectionMatrix, cos, dot, float, length, mix, modelViewMatrix, normalLocal, positionGeometry, property, sin, smoothstep, transformNormalToView, varying, vec2, vec3, vec4, wgslFn } from 'three/tsl';
import { FLAME } from '../../../vendor/3d_engine/flame.js';

/** ember, outer, middle, hot, core, by heat 0..1 */
export function flameRamp(V, h) { const R = V.u('uRamp', 'vec4'), c = (k) => V.u(k, 'color'); let q = mix(c('uEmber'), c('uOuter'), smoothstep(0, R.x, h)); q = mix(q, c('uMid'), smoothstep(R.x, R.y, h)); q = mix(q, c('uHot'), smoothstep(R.y, R.z, h)); return mix(q, c('uCore'), smoothstep(R.z, R.w, h)); }

const h3 = wgslFn(`fn fHash(q: vec3<f32>) -> f32 { var p = fract(q * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }`);
const noise = wgslFn(`fn fNoise(x: vec3<f32>) -> f32 { let i = floor(x); var f = fract(x); f = f * f * (3.0 - 2.0 * f); let o = vec2<f32>(0.0, 1.0);
  return mix(mix(mix(fHash(i), fHash(i + o.yxx), f.x), mix(fHash(i + o.xyx), fHash(i + o.yyx), f.x), f.y), mix(mix(fHash(i + o.xxy), fHash(i + o.yxy), f.x), mix(fHash(i + o.xyy), fHash(i + o.yyy), f.x), f.y), f.z); }`, [h3]);

export function flame(m, V) {
  const K = FLAME.shader, f = (k) => V.u(k, 'float'), v = (k, n) => V.u(k, `vec${n}`), kind = attribute('aKind', 'float'), info = attribute('aInfo', 'vec3'), t = f('uTime'), s = f('uSeed'), on = f('uOn'), warn = f('uWarn'), off = on.oneMinus(), warnOnly = warn.mul(off), burn = on.max(warn.mul(f('uPilot')));
  const vN = property('vec3', 'flameN'), vP = property('vec3', 'flameP'), vV = property('vec3', 'flameV'), G = v('uGlow', 4), W = v('uGlowWarn', 3), P0 = positionGeometry, rad = f('uRad');
  const corner = Fn(() => {
    const p = vec3(P0).toVar(), mv = vec4(0, 0, 0, 1).toVar(); vN.assign(transformNormalToView(normalLocal).normalize()); vP.assign(vec3(P0.x.div(rad), P0.z.div(rad), 0));
    If(kind.lessThan(0.5), () => {
      const u = info.x, FL = v('uFlickLen', 3), FR = v('uFlickRad', 3), SW = v('uSway', 3), TN = v('uTongue', 4), O = v('uOff', 2);
      const tall = mix(O.x, 1, burn).mul(sin(t.mul(FL.y).add(s)).mul(K.lenMix[0]).add(sin(t.mul(FL.z).add(s.mul(K.phase.len2))).mul(K.lenMix[1])).mul(FL.x).add(1));
      const wide = mix(O.y, 1, burn).mul(sin(t.mul(FR.y).sub(u.mul(FR.z)).add(s.mul(K.phase.rad))).mul(FR.x).add(sin(info.y.mul(TN.y).add(t.mul(TN.z)).sub(u.mul(TN.w)).add(s)).mul(TN.x).mul(u)).add(1)), sw = SW.x.mul(f('uSwayScale')).mul(u).mul(u).mul(f('uLen')).mul(burn);
      p.assign(vec3(P0.x.mul(wide), P0.y.mul(tall), P0.z.mul(wide))); p.x.addAssign(sw.mul(sin(t.mul(SW.y).add(s)).add(sin(t.mul(SW.z).add(s.mul(K.phase.swayX2)).add(u.mul(K.swayAlong[0]))).mul(K.swayHarm))));
      p.z.addAssign(sw.mul(sin(t.mul(SW.y).mul(K.swayZRate[0]).add(s.mul(K.phase.swayZ1))).add(sin(t.mul(SW.z).mul(K.swayZRate[1]).add(s.mul(K.phase.swayZ2)).add(u.mul(K.swayAlong[1]))).mul(K.swayHarm)))); vP.z.assign(u); mv.assign(modelViewMatrix.mul(vec4(p, 1)));
    }).ElseIf(kind.lessThan(1.5), () => { // the glow: it faces you, long along the flame as you see it
      mv.assign(modelViewMatrix.mul(vec4(0, mix(0, G.z, on).mul(f('uLen')), 0, 1))); const ax = modelViewMatrix.mul(vec4(0, 1, 0, 0)).xy.toVar(), sy = length(modelViewMatrix.element(1).xyz), sx = length(modelViewMatrix.element(0).xyz), al = length(ax).div(sy.max(1e-4)), dir = length(ax).greaterThan(1e-5).select(ax.div(length(ax).max(1e-5)), vec2(0, 1)).toVar(), none = f('uGlowOff');
      const long = mix(none, mix(G.y.mul(sx), G.x.mul(sy), al), on).max(W.x.mul(warnOnly)).mul(0.5), wide = mix(none, G.y.mul(sx), on).max(W.x.mul(warnOnly)).mul(0.5); mv.xy.addAssign(dir.mul(info.y).mul(long).add(vec2(dir.y.negate(), dir.x).mul(info.x).mul(wide))); mv.xyz.addAssign(mv.xyz.negate().normalize().mul(f('uGlowPush'))); vP.assign(vec3(0));
    }).Else(() => { mv.assign(modelViewMatrix.mul(vec4(p, 1))); });
    vV.assign(mv.xyz); return cameraProjectionMatrix.mul(mv);
  });
  m.vertexNode = corner(); const N = varying(vN), P = varying(vP), S = varying(vV), kindF = varying(kind), I = varying(info), T = K.throat; void cos;
  m.colorNode = Fn(() => {
    const col = vec3(0).toVar();
    If(kindF.lessThan(0.5), () => {
      const Q = v('uNoise', 4), E = v('uErode', 2), u = P.z, facing = abs(dot(N.normalize(), S.negate().normalize())).toVar(), q = vec3(P.x.mul(Q.x), P.y.mul(Q.x), u.mul(Q.y).sub(t.mul(f('uNoiseSpeed')))).add(s.mul(K.phase.noise)).toVar(), n = noise(q).mul(K.octaves[0]).add(noise(q.mul(K.octaveScale).add(K.octaveShift)).mul(K.octaves[1])).toVar();
      const heat = facing.pow(f('uFacingPow')).mul(mix(1, f('uTipHeat'), u)).mul(Q.z.oneMinus().add(Q.z.mul(2).mul(n))), bright = f('uIntensity').mul(smoothstep(0, E.y, n.add(E.x).sub(u))).mul(Q.w.oneMinus().add(Q.w.mul(2).mul(n).mul(n))).mul(mix(f('uEdge'), 1, smoothstep(0, K.facingSoft, facing))).mul(smoothstep(0, K.burnFade, burn));
      col.assign(flameRamp(V, heat.mul(mix(K.lowBurnHeat, 1, burn)).clamp(0, 1)).mul(bright));
    }).ElseIf(kindF.lessThan(1.5), () => { const g = length(I.xy).oneMinus().max(0), L = v('uGlowI', 2); col.assign(V.u('uGlowCol', 'color').mul(L.x.mul(on).add(L.y.mul(off).mul(warnOnly.oneMinus()))).add(V.u('uTele', 'color').mul(W.y.mul(warnOnly))).mul(g.mul(g))); })
      .Else(() => { const n = noise(vec3(P.xy.mul(T.noiseScale), t.mul(T.noiseRate).add(s))).toVar(), H = v('uThroat', 2), line = (l) => n.mul(l[1]).add(l[0]); col.assign(flameRamp(V, line(T.ember)).mul(H.x.mul(off).mul(warnOnly.oneMinus())).add(V.u('uTele', 'color').mul(W.z.mul(warnOnly)).mul(line(T.warn))).add(flameRamp(V, line(T.burn)).mul(H.y.mul(on))).mul(smoothstep(T.rimStart, 1, length(P.xy)).oneMinus())); });
    return vec4(col, 1);
  })(); void float;
}

// render/ash.js: patches of light grey on someone the cannon went off near, his cap knocked crooked, his lids closing slowly. Put on over whatever he wears.
import { Fn, cos, dot, float, materialColor, mix, positionGeometry, positionLocal, sin, smoothstep, step, uniform, varying, vec2, vec3, vec4, wgslFn } from 'three/tsl';
import { Color } from 'three/webgpu';
import { ASH } from '../../render/ash.js';

const hash = wgslFn('fn ashHash(p: vec3<f32>) -> f32 { return fract(sin(dot(p, vec3<f32>(12.99, 78.23, 37.72))) * 43758.55); }');
const noise = wgslFn(`fn ashNoise(p: vec3<f32>) -> f32 { let i = floor(p); var k = fract(p); k = k * k * (3.0 - 2.0 * k); let o = vec2<f32>(0.0, 1.0);
  return mix(mix(mix(ashHash(i), ashHash(i + o.yxx), k.x), mix(ashHash(i + o.xyx), ashHash(i + o.yyx), k.x), k.y), mix(mix(ashHash(i + o.xxy), ashHash(i + o.yxy), k.x), mix(ashHash(i + o.xyy), ashHash(i + o.yyy), k.x), k.y), k.z); }`, [hash]);

export function ash(m, V, { material }, A = ASH) {
  const kind = /\|ash-(\w+)$/.exec(material.customProgramCacheKey())?.[1], S = kind === 'skin' ? A.skin : A.cloth, patches = A[kind]?.patches ?? [], wash = kind === 'skin' ? 0 : A.wash, base = m.colorNode ?? materialColor, at = varying(positionGeometry), grey = uniform(new Color(A.color));
  m.colorNode = Fn(() => {
    const c = vec4(base).toVar(), n = noise(at.mul(95)).toVar(), d = float(0).toVar(); for (const [x, y, z, r] of patches) d.assign(d.max(smoothstep(0.6, 1, at.sub(vec3(x, y, z)).length().div(n.mul(2).sub(1).mul(A.edge).add(1).mul(r))).oneMinus()));
    c.rgb.assign(mix(c.rgb, grey, d.mul(S.strength).mul(noise(at.mul(230)).mul(0.6).add(0.7)).max(dot(c.rgb, vec3(0.2126, 0.7152, 0.0722)).mul(3).add(0.25).clamp(0.25, 1).mul(wash)))); return c;
  })();
  if (kind !== 'skin' && kind !== 'cloth') return; const before = m.beforeBones, P = positionGeometry;
  m.beforeBones = function (b) {
    before?.call(this, b);
    if (kind === 'cloth') { const T = V.u('uAshTilt', 'float'), c = cos(T), s = sin(T), y0 = A.cap.from, q = positionLocal.xy.sub(vec2(0, y0)).toVar(); positionLocal.assign(P.y.greaterThan(y0).select(vec3(c.mul(q.x).sub(s.mul(q.y)), s.mul(q.x).add(c.mul(q.y)).add(y0), positionLocal.z), positionLocal)); return; }
    const E = V.list('uAshEyes', 'vec3'), L = A.lids; for (const i of [0, 1]) { const e = E.element(i), w = V.u('uAshBlink', 'float').mul(smoothstep(0.8, 1.4, P.xy.sub(e.xy).div(vec2(L.wide, L.tall)).length()).oneMinus()).mul(step(e.z.sub(0.025), P.z)), y = e.y.sub(L.meet); positionLocal.assign(vec3(positionLocal.x, mix(positionLocal.y, y, w.mul(step(y, P.y))), mix(positionLocal.z, positionLocal.z.max(e.z.add(0.0015)), w.mul(step(y.sub(0.005), P.y))))); }
  };
}

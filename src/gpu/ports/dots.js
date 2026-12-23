// Clouds of points as small squares that face you (../points.js): motes.js dust, smoke and embers, flame.js puffs, and three's own plain points (stars,
// fireworks, sparks). `center` is where the point is.
import { Fn, attribute, cameraProjectionMatrix, cos, fract, materialColor, mix, modelViewMatrix, positionGeometry, sin, smoothstep, varying, vec2, vec3, vec4, viewportSize, float } from 'three/tsl';
import { flameRamp } from './flame.js';
import { FLAME } from '../../../vendor/3d_engine/flame.js';

const TAU = 6.283185307, at = (k) => attribute(k, 'vec4');
/** A square of so many pixels at a place in the object's own frame. px(clip-space depth of view) -> pixels */
const square = (place, px) => Fn(() => { const v = modelViewMatrix.mul(vec4(place, 1)).toVar(), c = cameraProjectionMatrix.mul(v).toVar(); return vec4(c.xy.add(positionGeometry.xy.mul(px(v)).div(viewportSize.mul(0.5)).mul(c.w)), c.zw); })();
const up = cameraProjectionMatrix.element(1).y, round = () => varying(positionGeometry.xy).length().mul(2);

export function motes(m, V) {
  const f = (k) => V.u(k, 'float'), v = (k, n) => V.u(k, `vec${n}`), T = f('uTime'), A = at('aA'), B = at('aB'), C = attribute('aC', 'vec2'); let place, alpha, col;
  if (V.has('uSpread')) {
    const per = v('uPeriod', 2), om = float(TAU).div(mix(per.x, per.y, B.w)), amp = v('uAmp', 3), wide = v('uSpread', 3), p = fract(T.div(f('uLife')).add(A.w)), fade = f('uFade');
    place = vec3(A.x.sub(0.5).mul(wide.x), amp.y.add(A.y.mul(wide.y)), A.z.sub(0.5).mul(wide.z)).add(amp.mul(sin(v('uRates', 3).mul(T.mul(om)).add(B.xyz.mul(TAU))))); alpha = f('uOpacity').mul(smoothstep(0, fade, p)).mul(smoothstep(0, fade, p.oneMinus())); col = V.u('uColour', 'color');
  } else {
    const life = v('uLife', 2), io = v('uFadeIO', 2), wob = v('uWobble', 2), p = fract(T.div(mix(life.x, life.y, B.w)).add(A.w)), ang = A.y.mul(TAU), rr = f('uSpawn').mul(A.x.sqrt()), th = A.z.mul(TAU).add(p.mul(f('uTurns')).mul(TAU)), low = f('uAmpMin'), far = f('uWander').mul(p).mul(low.add(low.oneMinus().mul(B.x))), cool = f('uCool');
    place = vec3(rr.mul(cos(ang)).add(sin(th).mul(far)), p.mul(f('uHeight')), rr.mul(sin(ang)).add(wob.x.mul(sin(wob.y.mul(th).add(B.y.mul(TAU)))).mul(far)));
    alpha = f('uOpacity').mul(smoothstep(0, io.x, p)).mul(smoothstep(io.y.oneMinus(), 1, p).oneMinus()).mul(sin(T.mul(f('uFlickRate')).add(C.y.mul(TAU))).add(1).mul(0.5).mul(f('uFlicker')).oneMinus());
    col = p.lessThan(cool).select(mix(V.u('uHot', 'color'), V.u('uMid', 'color'), p.div(cool)), mix(V.u('uMid', 'color'), V.u('uDark', 'color'), p.sub(cool).div(cool.oneMinus())));
  }
  const vary = f('uSizeSpread'), size = f('uSize').mul(vary.oneMinus().add(vary.mul(2).mul(C.x)));
  m.vertexNode = square(place, (q) => size.mul(f('uHalfH')).mul(up).div(q.z.negate()).clamp(f('uMinPx'), f('uMaxPx'))); m.colorNode = vec4(varying(vec3(col)), varying(alpha).mul(smoothstep(f('uSoft'), 1, round()).oneMinus()));
}

export function puffs(m, V) {
  const K = FLAME.shader.puff, f = (k) => V.u(k, 'float'), v2 = (k) => V.u(k, 'vec2'), R = at('aR'), seed = f('uSeed'), on = f('uOn'), sp = v2('uSpeed'), reach = f('uLen').mul(f('uReach')), wide = v2('uSpread'), size = v2('uSize');
  const p = fract(f('uTime').mul(sp.x).mul(sp.y.oneMinus().add(sp.y.mul(2).mul(R.z))).add(R.w).add(seed.mul(K.seedShift))), along = p.mul(reach), side = R.xy.sub(0.5).mul(2).mul(mix(wide.x, wide.y, p)).add(vec2(sin(p.mul(K.curlFreq[0]).add(R.x.mul(K.curlSpread)).add(seed)), cos(p.mul(K.curlFreq[1]).add(R.y.mul(K.curlSpread)).add(seed))).mul(f('uCurl').mul(p)));
  const much = f('uPuffI').mul(on).mul(smoothstep(0, f('uFadeIn'), p)).mul(p.oneMinus().pow(K.fadePow)).mul(along.lessThanEqual(mix(f('uOffLen'), 1, on).mul(reach)).select(1, 0));
  m.vertexNode = square(vec3(side.x, along, side.y), (q) => mix(size.x, size.y, p).mul(f('uHalfH')).mul(up).div(q.z.negate()).max(1)); m.colorNode = vec4(varying(flameRamp(V, p.mul(K.cool).oneMinus())).mul(varying(much)).mul(round().oneMinus().max(0).pow(2)), 1);
}

/** three.js's own points: PointsMaterial. */
export function plainPoints(m, V, { material, geometry }) {
  const size = V.of('float', (q) => q.size), dpr = V.ratio(), half = viewportSize.y.mul(0.5), centre = attribute('center', 'vec3'); m.vertexNode = square(centre, (q) => (material.sizeAttenuation ? size.mul(half).div(q.z.negate()) : size.mul(dpr)));
  if (geometry.attributes.color) m.colorNode = vec4(materialColor).mul(vec4(varying(attribute('color', 'vec3')), 1)); m.vertexColors = false;
}

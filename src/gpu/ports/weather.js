// weather.js: broad patches of lighter and darker over the ground and walls, dirt at the foot of a wall.
import { materialColor, positionWorld, normalWorldGeometry, uv, vec2, vec3, vec4, Fn, mix, smoothstep, step } from 'three/tsl';

export function weather(m, V, { material }) {
  if (!material.map) return; const map = V.pic((q) => q.map), W = V.u('uWeather', 'vec4'), dirt = V.u('uDirt', 'color'), ground = V.u('uGround', 'float'), turn = V.of('mat3', (q) => q.map.matrix), base = m.colorNode ?? materialColor;
  m.colorNode = Fn(() => {
    const L = vec3(0.3, 0.55, 0.15), c = vec4(base).toVar(), at = turn.mul(vec3(uv(material.map.channel), 1)).xy.mul(W.y).toVar(), mean = map.sample(vec2(0.5)).level(9).rgb.dot(L).max(0.02);
    const a = map.sample(at.add(0.37)).bias(3).rgb.dot(L).div(mean).toVar(), b = map.sample(at.yx.mul(0.31).add(0.11)).bias(3).rgb.dot(L).div(mean), patchy = a.mul(0.5).add(b.mul(0.5)).clamp(0, 2);
    const foot = smoothstep(0, W.w.mul(a.mul(0.6).add(0.55)), positionWorld.y.sub(ground)).oneMinus().mul(step(0.6, normalWorldGeometry.y.abs()).oneMinus());
    c.rgb.mulAssign(patchy.sub(1).mul(2.2).add(1).clamp(0.55, 1.4).sub(1).mul(W.x).add(1)); c.rgb.assign(mix(c.rgb, c.rgb.mul(dirt).mul(1.6), foot.mul(W.z).mul(1.4))); return c;
  })();
}

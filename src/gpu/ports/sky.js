// day_light.js: the dome with its glow round the sun and its streaks of cloud, always behind everything.
import { Fn, positionLocal, positionGeometry, cameraProjectionMatrix, modelViewMatrix, varying, vec4, mix, smoothstep, sin } from 'three/tsl';

export function sky(m, V) {
  const top = V.u('top', 'color'), low = V.u('low', 'color'), sun = V.u('sunCol', 'color'), dir = V.u('dir', 'vec3'), night = V.u('night', 'float');
  m.vertexNode = Fn(() => { const p = cameraProjectionMatrix.mul(modelViewMatrix.mul(vec4(positionLocal, 1))).toVar(); return p.xyww; })();
  m.fog = false; m.colorNode = Fn(() => {
    const d = varying(positionGeometry).normalize().toVar(), h = d.y.clamp(0, 1).toVar(), s = d.dot(dir).max(0).toVar(), c = mix(low, top, h.pow(0.55)).toVar();
    const streak = sin(d.x.mul(9).add(sin(d.z.mul(7)).mul(1.3))).mul(sin(d.y.mul(46).add(d.x.mul(4))));
    c.addAssign(low.mul(0.06).mul(smoothstep(0.45, 1, streak)).mul(smoothstep(0.03, 0.18, h)).mul(smoothstep(0.3, 0.6, h).oneMinus()).mul(night.mul(0.7).oneMinus()));
    c.addAssign(sun.mul(s.pow(6).mul(0.16).add(s.pow(60).mul(0.3)).add(smoothstep(0.9991, 0.9995, s).mul(1.6))).mul(night.mul(0.55).oneMinus())); return vec4(c, 1);
  })();
}

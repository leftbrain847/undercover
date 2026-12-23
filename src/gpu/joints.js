// Limbs that keep their width when they bend: the engine's joint_skin.js, which patches WebGL's skinning text, as TSL. For every skinned mesh with `jointAt`.
import { Fn, OnObjectUpdate, attribute, reference, referenceBuffer, positionLocal, normalLocal, tangentLocal, mat3, vec3, vec4, float, select, mix, smoothstep, wgslFn } from 'three/tsl';
import { JOINT_SKIN } from '../../vendor/3d_engine/joint_skin.js';

const polar = wgslFn(`fn jsPolar(m: mat3x3<f32>) -> mat3x3<f32> {
  var a = m;
  for (var i = 0; i < ${JOINT_SKIN.steps}; i++) { let c = mat3x3<f32>(cross(a[1], a[2]), cross(a[2], a[0]), cross(a[0], a[1])); let d = dot(a[0], c[0]); if (abs(d) < 1e-6) { break; } a = 0.5 * (a + c * (1.0 / d)); }
  return a;
}`), moved = new WeakMap();

export const jointSkinning = (mesh, geometry) => Fn(() => {
  const I = attribute('skinIndex', 'uvec4'), W = attribute('skinWeight', 'vec4'), J = attribute('jointAt', 'vec4'), bind = reference('bindMatrix', 'mat4'), back = reference('bindMatrixInverse', 'mat4'), bones = referenceBuffer('skeleton.boneMatrices', 'mat4', mesh.skeleton.bones.length);
  OnObjectUpdate(({ object, frameId }) => { const s = object.skeleton; if (moved.get(s) !== frameId) { moved.set(s, frameId); s.update(); } });
  const B = ['x', 'y', 'z', 'w'].map((k) => [bones.element(I[k]).toVar(), W[k]]), sum = (f) => B.map(([m, w]) => f(m).mul(w)).reduce((a, b) => a.add(b));
  const on = J.xyz.dot(J.xyz).greaterThan(0).and(W.x.max(W.y).max(W.z).max(W.w).lessThan(JOINT_SKIN.single)).toVar(), skin = B.map(([m, w]) => m.mul(w)).reduce((a, b) => a.add(b)).toVar(), Q = polar(mat3(skin)).toVar();
  const size = sum((m) => vec3(m.element(0).xyz.length(), m.element(1).xyz.length(), m.element(2).xyz.length())), from = bind.mul(vec4(positionLocal, 1)).toVar(), plain = skin.mul(from).xyz.toVar(), jc = bind.mul(vec4(J.xyz, 1)).toVar(), at = skin.mul(jc).xyz, off = from.xyz.sub(jc.xyz).toVar();
  const turned = mix(at.add(Q.mul(size.mul(off))), plain, smoothstep(J.w.mul(JOINT_SKIN.inner), J.w.max(1e-4), off.length()));
  positionLocal.assign(back.mul(vec4(select(on, turned, plain), 1)).xyz);
  const turn = (v) => { const q = mat3(bind).mul(v).toVar(); return mat3(back).mul(select(on, Q.mul(q), mat3(skin).mul(q))); };
  normalLocal.assign(turn(normalLocal)); if (geometry.attributes.tangent) tangentLocal.assign(turn(tangentLocal)); void float;
}, 'void')();

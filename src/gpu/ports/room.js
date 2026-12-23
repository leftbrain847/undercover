// room_light.js: rooms lit by light worked out ahead of time. Two ways, as there: a surface with a place in the light map, or anything standing in the room.
import { normalWorld, normalWorldGeometry, positionWorld, modelWorldMatrix, uv, vec3, vec4, mat3, attribute, varying } from 'three/tsl';

export function room(m, V, { geometry }) {
  const inv = V.u('uRoomInv', 'mat4'), range = V.u('uRoomRange', 'vec2'), lamps = V.u('uRoomLamps', 'color'), sky = V.u('uRoomSky', 'color'), direct = V.u('uRoomDirect', 'float'), shine = V.u('uRoomShine', 'float'), turn = mat3(inv);
  /** how much light of each kind is here, and how much more or less of it this slope gets */
  const inAir = (N) => {
    const box = V.u('uRoomBox', 'vec4'), S = V.cells('uRoomAir'), q = inv.mul(vec4(positionWorld, 1)).xyz.add(turn.mul(normalWorldGeometry).normalize().mul(0.25)).toVar();
    const c = vec3(q.x.div(box.x).mul(0.5).add(0.5), q.y.sub(box.z).div(box.w.sub(box.z)), q.z.div(box.y).mul(0.5).add(0.5)).clamp(0, 1).mul(S.sub(1)).add(0.5).div(S).toVar();
    return [V.tex3('uRoomAir').sample(c).rg.toVar(), V.tex3('uRoomAirDir').sample(c).rgb.mul(2).sub(1).dot(N).mul(2.2).add(1).max(0.08)];
  };
  const onMap = (N) => {
    const at = uv(1), F = turn.mul(geometry.attributes.flat_n ? varying(modelWorldMatrix.mul(vec4(attribute('flat_n', 'vec3'), 0)).xyz).normalize() : normalWorldGeometry), W = V.tex('uRoomDir').sample(at).rgb.mul(2).sub(1).toVar(), A = W.length().oneMinus().add(0.12).toVar();
    return [V.pic((q) => q.lightMap).sample(at).rg.toVar(), A.add(W.dot(N)).div(A.add(W.dot(F)).max(0.12)).clamp(0.12, 2.2)];
  };
  const model = m.setupLightingModel; m.setupLightMap = () => null; // read here instead
  m.setupLightingModel = function (b) {
    const M = model.call(this, b), indirect = M.indirect;
    M.indirect = function (builder) {
      const { irradiance, iblIrradiance, radiance, reflectedLight } = builder.context, N = turn.mul(normalWorld).toVar(), [how, slope] = V.has('uRoomAir') ? inAir(N) : onMap(N);
      const E = lamps.mul(how.r.mul(how.r).mul(range.x)).add(sky.mul(how.g.mul(how.g).mul(range.y))).mul(Math.PI).mul(slope).toVar();
      reflectedLight.directDiffuse.mulAssign(direct); irradiance.assign(E); iblIrradiance.assign(vec3(0)); radiance.mulAssign(shine.mul(E.dot(vec3(0.1)).min(1.6))); return indirect.call(this, builder);
    }; return M;
  };
}

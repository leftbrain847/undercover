// prop_sets.js: the fine grain over every baked sheet; fine_horse.js: the coat over the shared horse, and its hair.
import { materialColor, materialRoughness, normalViewGeometry, uv, vec3, vec4, specularColor, specularColorBlended, specularF90, Fn, mix, smoothstep } from 'three/tsl';
import { PROP_SETS } from '../../../vendor/3d_engine/prop_sets.js';
import { FINE_HORSE } from '../../../vendor/3d_engine/kits/street_1924/fine_horse.js';

export function props(m, V) {
  const G = PROP_SETS.grain, grain = V.tex('grainMap').sample(uv().mul(G.repeat)).r.sub(0.502).toVar(), base = m.colorNode ?? materialColor, rough = m.roughnessNode ?? materialRoughness;
  m.colorNode = vec4(vec4(base).rgb.mul(grain.mul(G.color * 2).add(1)), vec4(base).a); m.roughnessNode = rough.add(grain.mul(G.rough * 2)).clamp(0.03, 1);
}

export function horse(m, V) {
  const mask = V.tex('maskMap').sample(uv()).rgb.toVar(), coat = V.u('coatColor', 'color'), points = V.u('pointColor', 'color');
  m.colorNode = Fn(() => { const c = vec4(materialColor).toVar(), k = smoothstep(0.1, 0.9, mask.r), shade = c.rgb.dot(vec3(0.3333)).div(mask.r.oneMinus().max(0.3)).min(0.36).mul(4), own = c.rgb.sub(mask.r.oneMinus().mul(0.25)).max(0.004); return vec4(mix(mix(coat, points, mask.b).mul(shade), own, k), c.a); })();
  m.roughnessNode = mask.g;
}

/** A lock is lit by the way the neck faces, from either side; black hair stays black in sky light. */
export function horseHair(m) {
  const H = FINE_HORSE.hair; m.colorNode = Fn(() => { const c = vec4(materialColor).toVar(); return vec4(c.rgb.mul(mix(H.root, 1.15, smoothstep(0, 0.7, uv().y.oneMinus()))), c.a); })(); m.normalNode = normalViewGeometry;
  const own = m.setupSpecular; m.setupSpecular = function (b) { own.call(this, b); specularColor.mulAssign(H.shine); specularColorBlended.mulAssign(H.shine); specularF90.assign(H.shine); };
}

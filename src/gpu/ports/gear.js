// gear.js garmentMaterial: the drawn outfits (caps, belts, and everyone further off). Slots of colour, camouflage, checks and stripes, bands, prints, a knit's
// grain and the folds. Not here: the close-up jersey and denim weaves and the sewn-on patch's shadow, which none of this game's outfits use.
import { Fn, dFdx, dFdy, diffuseColor, float, frontFacing, fwidth, int, materialColor, mix, normalView, positionView, positionViewDirection, property, sampler, select, smoothstep, varying, vec2, vec3, vec4, wgslFn } from 'three/tsl';
import { GEAR } from '../../../vendor/3d_engine/gear.js';
import { noise3, bump } from './noise.js';

const camoHash = wgslFn(`fn gCamoH(p: vec3<f32>) -> f32 { return fract(sin(dot(p, vec3<f32>(127.1, 311.7, 74.7))) * 43758.5453); }`);
const camoV = wgslFn(`fn gCamoV(p: vec3<f32>) -> f32 { let i = floor(p); var f = fract(p); f = f * f * (3.0 - 2.0 * f); let o = vec2<f32>(0.0, 1.0);
  return mix(mix(mix(gCamoH(i), gCamoH(i + o.yxx), f.x), mix(gCamoH(i + o.xyx), gCamoH(i + o.yyx), f.x), f.y), mix(mix(gCamoH(i + o.xxy), gCamoH(i + o.yxy), f.x), mix(gCamoH(i + o.xyy), gCamoH(i + o.yyy), f.x), f.y), f.z); }`, [camoHash]);
/** the cloth's own colour: P: pattern (1 stripes, 2 check, 3 camouflage), its size in metres */
const cloth = wgslFn(`fn gCloth(P: vec4<f32>, p: vec3<f32>, fw: f32, c: vec3<f32>, c2: vec3<f32>) -> vec3<f32> {
  if (P.x > 2.5) { let q = p / P.y; let r = q + vec3<f32>(17.3, 5.1, 9.7); let n1 = gCamoV(q) * 0.65 + gCamoV(q * 2.3) * 0.35; let n2 = gCamoV(r) * 0.65 + gCamoV(r * 2.3) * 0.35; return mix(mix(c, c2, smoothstep(0.58, 0.62, n1)), vec3<f32>(0.035), smoothstep(0.64, 0.68, n2)); }
  if (P.x > 1.5) { let q = floor(p / P.y); let s = q.x + q.y + q.z; let k = s - 2.0 * floor(s * 0.5); return mix(mix(c, c2, k), mix(c, c2, 0.5), smoothstep(0.35, 0.9, fw / P.y)); }
  if (P.x > 0.5) { return mix(c, c2, step(0.5, fract(p.x / P.y))); } return c; }`, [camoV]);
const knit = wgslFn(`fn gKnitAt(p: vec3<f32>, fw: vec3<f32>, cell: f32) -> f32 { let q = p / cell; let f = abs(fract(q) - 0.5); let k = 1.0 - smoothstep(0.18, 0.32, max(max(f.x, f.y), f.z) - min(min(f.x, f.y), f.z) * 0.5); return mix(k, 0.5, smoothstep(0.35, 0.9, length(fw / cell))); }`);
/** the ridges of three families of folds, less their means: hanging, pulled, bunched. q: round and along the cloth (m); s: their spacings */
const folds = wgslFn(`fn gFolds(q: vec2<f32>, s: vec4<f32>) -> vec3<f32> {
  let xD = (2.0 * (0.75 * gNoise(vec3<f32>(q.x / s.x, q.y * 2.0, 11.0)) + 0.25 * gNoise(vec3<f32>(q.x / s.x * 2.3, q.y * 4.5, 12.0))) - 1.0) / 0.35; let rD = exp(-xD * xD) * smoothstep(0.2, 0.6, gNoise(vec3<f32>(q.x / s.x * 0.5, q.y * 1.5, 13.0)));
  var rT = 0.0; for (var k = 0; k < 2; k++) { let sg = select(-1.0, 1.0, k == 0); let w = smoothstep(-0.03, 0.03, sg * q.x); if (w <= 0.0) { continue; } let d = vec2<f32>(0.894 * sg, 0.447); let u = dot(q, d); let v = dot(q, vec2<f32>(-d.y, d.x)); let z = 9.0 * f32(k);
    let xT = (2.0 * (0.75 * gNoise(vec3<f32>(v / s.z, u * 5.0, 21.0 + z)) + 0.25 * gNoise(vec3<f32>(v / s.z * 2.1, u * 9.0, 22.0 + z))) - 1.0) / 0.3; rT += w * exp(-xT * xT) * smoothstep(0.3, 0.7, gNoise(vec3<f32>(v / s.z * 0.4, u * 3.0, 23.0 + z))); }
  let xS = (2.0 * (0.75 * gNoise(vec3<f32>(q.x * 6.0, q.y / s.w, 31.0)) + 0.25 * gNoise(vec3<f32>(q.x * 13.0, q.y / s.w * 2.2, 32.0))) - 1.0) / 0.35; return vec3<f32>(rD - 0.37, rT - 0.25, exp(-xS * xS) - 0.56); }`, [noise3]);
/** one print: its colour, and how much of it is here. M: slot, frame (front, back, on the garment), depth, facing */
const print = wgslFn(`fn gPrintAt(slot: i32, M: vec4<f32>, R: vec4<f32>, cell: vec4<f32>, p: vec3<f32>, a: vec3<f32>, tex: texture_2d<f32>, smp: sampler) -> vec4<f32> {
  if (M.x < 0.0 || i32(M.x + 0.5) != slot) { return vec4<f32>(0.0); } var q = a.xy; var face = 1.0;
  if (M.y < 0.5) { if (M.w > 0.0) { face = smoothstep(M.w - 0.15, M.w + 0.1, a.z); } else if (p.z < M.z + 0.05) { return vec4<f32>(0.0); } q = p.xy; }
  else if (M.y < 1.5) { if (M.w > 0.0) { face = smoothstep(M.w - 0.15, M.w + 0.1, -a.z); } else if (p.z > M.z - 0.05) { return vec4<f32>(0.0); } q = vec2<f32>(-p.x, p.y); }
  else if (a.z <= 0.0) { return vec4<f32>(0.0); }
  let t = (q - R.xy) / R.zw + 0.5; if (face <= 0.0 || t.x < 0.012 || t.x > 0.988 || t.y < 0.012 || t.y > 0.988) { return vec4<f32>(0.0); } let c = textureSampleLevel(tex, smp, mix(cell.xy, cell.zw, t), 0.0); return vec4<f32>(c.rgb, c.a * face); }`);
const band = wgslFn(`fn gBandAt(slot: i32, b: vec4<f32>, a: vec3<f32>, fw: vec3<f32>) -> f32 { if (b.z < 0.0 || i32(b.w) / 2 != slot) { return 0.0; } let round = fract(b.w * 0.5) > 0.25; if (round && a.z <= 0.0) { return 0.0; } let x = select(a.y, a.x, round); let aa = max(1e-6, select(fw.y, fw.x, round) * 0.75); return smoothstep(b.x - aa, b.x + aa, x) * (1.0 - smoothstep(b.y - aa, b.y + aa, x)); }`);

export function gear(m, V, { material }) {
  const U = V.pack(['gC1', 'gC2', 'gPat', 'gFab', 'gFold', 'gPal', 'gBand', 'gPrint', 'gPrintCell', 'gPrintMeta']), slot = varying(V.at('gslot')), aux = varying(V.at('gaux')), rest = varying(V.at('gpos')), pull = varying(V.at('gfold')), atlas = material.userData.gear?.gAtlas?.value ? V.tex('gAtlas') : null;
  const S = { rough: property('float', 'gearRough'), sheen: property('float', 'gearSheen'), knit: property('float', 'gearKnit'), slope: property('vec2', 'gearSlope') };
  m.colorNode = Fn(() => {
    const s = int(slot.add(0.5)).clamp(0, GEAR.maxSlots - 1).toVar(), P = U.gPat.at(s).toVar(), fab = U.gFab.at(s).toVar(), p = vec3(rest).toVar(), a = vec3(aux).toVar(), fwP = fwidth(p).toVar(), fwA = fwidth(a).toVar(), c = cloth(P, p, fwP.length(), U.gC1.at(s).xyz, U.gC2.at(s).xyz).toVar(), printed = float(0).toVar();
    for (let i = 0; i < GEAR.maxSlots * GEAR.maxBands; i++) { const b = U.gBand.at(i); c.assign(mix(c, U.gPal.at(int(b.z.max(0).add(0.5)).clamp(0, 7)).xyz, band(s, b, a, fwA))); }
    if (atlas) for (let i = 0; i < GEAR.maxPrints; i++) { const t = print(s, U.gPrintMeta.at(i), U.gPrint.at(i), U.gPrintCell.at(i), p, a, atlas, sampler(atlas)).toVar(); c.assign(mix(c, t.rgb, t.a)); printed.assign(printed.max(t.a)); }
    const kn = select(fab.x.greaterThan(0), knit(p, fwP, fab.y).sub(0.5).mul(fab.x).mul(printed.oneMinus()), float(0)).toVar(); c.mulAssign(kn.mul(0.16).add(1));
    const f = U.gFold.at(s).toVar(), high = f.y.mul(smoothstep(GEAR.wrap[0], GEAR.wrap[1], fwA.x).oneMinus()), k = pull.y.clamp(-1, 1), w = vec3(pull.x.mul(0.5).mul(k.oneMinus()), pull.x.mul(0.5).mul(k.add(1)), pull.z), r = folds(a.xy, f).toVar();
    S.slope.assign(vec2(w.dot(dFdx(r)), w.dot(dFdy(r))).mul(high)); c.mulAssign(w.dot(r).mul(0.06).mul(high.greaterThan(0).select(1, 0)).add(1));
    c.assign(select(frontFacing, c, c.mul(0.3))); S.rough.assign(P.z.add(kn.mul(0.18)).clamp(0.05, 1)); S.sheen.assign(P.w.mul(printed.mul(0.6).oneMinus())); S.knit.assign(kn); return vec4(materialColor.rgb.mul(c), 1);
  })();
  m.roughnessNode = S.rough; m.normalNode = bump(normalView, dFdx(positionView), dFdy(positionView), S.slope);
  const model = m.setupLightingModel; m.setupLightingModel = function (b) { // a soft sheen where the cloth turns away
    const M = model.call(this, b), finish = M.finish; M.finish = function (q) { finish.call(this, q); q.context.outgoingLight.addAssign(S.sheen.mul(normalView.dot(positionViewDirection).clamp(0, 1).oneMinus().pow(3)).mul(diffuseColor.rgb.mul(0.35).add(0.06)).mul(S.knit.mul(2).add(1))); }; return M; };
}

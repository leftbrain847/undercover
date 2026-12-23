// The small noises the engine's shaders use, in WGSL, number for number.
import { wgslFn } from 'three/tsl';

export const hash3 = wgslFn(`fn gHash(q: vec3<f32>) -> f32 { let m = q - 289.0 * floor(q / 289.0); var p = fract(m * 0.1031); p += dot(p, p.yzx + 33.33); return fract((p.x + p.y) * p.z); }`);
export const noise3 = wgslFn(`fn gNoise(p: vec3<f32>) -> f32 { let i = floor(p); var f = fract(p); f = f * f * (3.0 - 2.0 * f); let o = vec2<f32>(0.0, 1.0);
  return mix(mix(mix(gHash(i), gHash(i + o.yxx), f.x), mix(gHash(i + o.xyx), gHash(i + o.yyx), f.x), f.y), mix(mix(gHash(i + o.xxy), gHash(i + o.yxy), f.x), mix(gHash(i + o.xyy), gHash(i + o.yyy), f.x), f.y), f.z); }`, [hash3]);
export const hash2 = wgslFn(`fn sHash(q: vec2<f32>) -> f32 { var p = fract(q * vec2<f32>(0.1031, 0.1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }`);
export const noise2 = wgslFn(`fn sNoise(p: vec2<f32>) -> f32 { let i = floor(p); var f = fract(p); f = f * f * (3.0 - 2.0 * f); let o = vec2<f32>(0.0, 1.0); return mix(mix(sHash(i), sHash(i + o.yx), f.x), mix(sHash(i + o.xy), sHash(i + o.yy), f.x), f.y); }`, [hash2]);
/** A height's screen slopes as a bump on a normal: v: the view position; n: the normal; dh: how the height changes across and down the screen. */
export const bump = wgslFn(`fn gBump(n: vec3<f32>, sx: vec3<f32>, sy: vec3<f32>, dh: vec2<f32>) -> vec3<f32> { let r1 = cross(sy, n); let r2 = cross(n, sx); let det = dot(sx, r1); let g = sign(det) * (dh.x * r1 + dh.y * r2); if (abs(det) < 1e-14) { return n; } return normalize(abs(det) * n - g); }`);

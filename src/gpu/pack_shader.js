// The two compute shaders of pack.js, in WGSL. SHRINK makes a picture's next smaller size (colours averaged as light, as WebGL does); ENCODE is the engine's
// block encoder (pack_textures.js), step for step: two end colours for every 4 x 4 dots and the steps between them, fitted and refined once.
const HEAD = /* wgsl */`struct Size { w: u32, h: u32, bw: u32, bh: u32, at: u32, stride: u32, srgb: u32, none: u32 }
`;
export const SHRINK = HEAD + /* wgsl */`
@group(0) @binding(0) var big: texture_2d<f32>; @group(0) @binding(1) var small: texture_storage_2d<rgba8unorm, write>; @group(0) @binding(2) var<uniform> S: Size;
fn light(c: vec3<f32>) -> vec3<f32> { return select(c / 12.92, pow((c + 0.055) / 1.055, vec3<f32>(2.4)), c > vec3<f32>(0.04045)); }
fn screen(c: vec3<f32>) -> vec3<f32> { return select(c * 12.92, 1.055 * pow(max(c, vec3<f32>(0.0)), vec3<f32>(1.0 / 2.4)) - 0.055, c > vec3<f32>(0.0031308)); }
@compute @workgroup_size(8, 8) fn main(@builtin(global_invocation_id) q: vec3<u32>) {
  if (q.x >= S.w || q.y >= S.h) { return; } let last = textureDimensions(big) - 1u; var sum = vec4<f32>(0.0);
  for (var i = 0u; i < 4u; i++) { var c = textureLoad(big, min(q.xy * 2u + vec2<u32>(i & 1u, i >> 1u), last), 0); if (S.srgb == 1u) { c = vec4<f32>(light(c.rgb), c.a); } sum += c; }
  sum *= 0.25; if (S.srgb == 1u) { sum = vec4<f32>(screen(sum.rgb), sum.a); } textureStore(small, q.xy, sum);
}`;
export const ENCODE = HEAD + /* wgsl */`
@group(0) @binding(0) var map: texture_2d<f32>; @group(0) @binding(1) var<storage, read_write> blocks: array<u32>; @group(0) @binding(2) var<uniform> S: Size;
var<private> B: array<vec4<f32>, 16>; var<private> steps: array<u32, 16>; var<private> word: array<u32, 4>; var<private> a: vec4<f32>; var<private> b: vec4<f32>;
fn fit(top: f32) { // round the ends, order them as the format wants, and place every dot between them
  a = clamp(floor(a + 0.5), vec4<f32>(0.0), vec4<f32>(255.0)); b = clamp(floor(b + 0.5), vec4<f32>(0.0), vec4<f32>(255.0)); if (b.r + b.g + b.b < a.r + a.g + a.b) { let t = a; a = b; b = t; }
  let d = b - a; let l = max(dot(d, d), 1e-6); for (var i = 0; i < 16; i++) { steps[i] = u32(clamp(floor(dot(B[i] - a, d) / l * top + 0.5), 0.0, top)); }
}
fn put(v: u32, at: u32, bits: u32) { for (var i = 0u; i < bits; i++) { if (((v >> i) & 1u) != 0u) { word[(at + i) >> 5u] |= 1u << ((at + i) & 31u); } } }
@compute @workgroup_size(8, 8) fn main(@builtin(global_invocation_id) q: vec3<u32>) {
  if (q.x >= S.bw || q.y >= S.bh) { return; } let last = vec2<u32>(S.w, S.h) - 1u; var mean = vec4<f32>(0.0); var lo = vec4<f32>(255.0); var hi = vec4<f32>(0.0);
  for (var i = 0u; i < 16u; i++) { let c = clamp(textureLoad(map, min(q.xy * 4u + vec2<u32>(i & 3u, i >> 2u), last), 0), vec4<f32>(0.0), vec4<f32>(1.0)) * 255.0; B[i] = c; mean += c; lo = min(lo, c); hi = max(hi, c); }
  mean /= 16.0; let solid = lo.a > 254.5; if (solid) { mean.a = 255.0; for (var i = 0; i < 16; i++) { B[i].a = 255.0; } }
  var C = mat4x4<f32>(); for (var i = 0; i < 16; i++) { let d = B[i] - mean; C += mat4x4<f32>(d * d.x, d * d.y, d * d.z, d * d.w); }
  var r = hi - lo; if (solid) { r.a = 0.0; } var k = 0; for (var i = 1; i < 4; i++) { if (r[i] > r[k]) { k = i; } }
  var v = r * mix(vec4<f32>(-1.0), vec4<f32>(1.0), step(vec4<f32>(0.0), C[k])) + 1e-6; for (var i = 0; i < 5; i++) { v = C * v + v * 1e-6; v /= max(max(abs(v.x), abs(v.y)), max(max(abs(v.z), abs(v.w)), 1e-12)); } v = normalize(v);
  var t0 = 1e9; var t1 = -1e9; for (var i = 0; i < 16; i++) { let t = dot(B[i] - mean, v); t0 = min(t0, t); t1 = max(t1, t); }
  let top = select(3.0, 7.0, solid); a = mean + v * t0; b = mean + v * t1; fit(top);
  var aa = 0.0; var bb = 0.0; var ab = 0.0; var x = vec4<f32>(0.0); var y = vec4<f32>(0.0); for (var i = 0; i < 16; i++) { let t = f32(steps[i]) / top; let u = 1.0 - t; aa += u * u; bb += t * t; ab += u * t; x += u * B[i]; y += t * B[i]; }
  let det = aa * bb - ab * ab; if (abs(det) > 1e-3) { a = (x * bb - y * ab) / det; b = (y * aa - x * ab) / det; if (solid) { a.a = 255.0; b.a = 255.0; } fit(top); }
  put(select(0x42u, 0x53u, solid), 0u, 11u); put(select(12u, 8u, solid), 13u, 4u); // how the steps are stored, and that the ends are plain colours (with or without see-through)
  let n = select(4u, 3u, solid); let bits = select(2u, 3u, solid); for (var i = 0u; i < n; i++) { put(u32(a[i]), 17u + i * 16u, 8u); put(u32(b[i]), 25u + i * 16u, 8u); }
  for (var i = 0u; i < 16u; i++) { for (var j = 0u; j < bits; j++) { if (((steps[i] >> j) & 1u) != 0u) { let p = 127u - (i * bits + j); word[p >> 5u] |= 1u << (p & 31u); } } } // the steps run backwards from the end
  let at = S.at + q.y * S.stride + q.x * 4u; for (var i = 0u; i < 4u; i++) { blocks[at + i] = word[i]; }
}`;

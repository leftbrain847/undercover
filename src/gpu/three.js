// What `import ... from 'three'` means in the WebGPU bundle (scripts/build.mjs): three/webgpu, plus the few names it leaves out that the game and the engine
// use. The game's own files and the engine's are the same in both bundles.
export * from 'three/webgpu';
export { GameRenderer as WebGLRenderer } from './started.js';
import { Color } from 'three/webgpu';

/** Only the liquids' edge reads this, for its fog. */
export const UniformsLib = { fog: { fogDensity: { value: 0.00025 }, fogNear: { value: 1 }, fogFar: { value: 2000 }, fogColor: { value: new Color(0xffffff) } } };
/** Copies, as three's own: a value that can be cloned is, a picture or a number is not. */
const copyOf = (v) => (v?.clone && !v.isTexture ? v.clone() : v);
export const UniformsUtils = { merge: (l) => Object.fromEntries(l.flatMap((u) => Object.entries(u).map(([k, q]) => [k, { value: copyOf(q.value) }]))), clone: (u) => UniformsUtils.merge([u]) };
/** WebGL's shader text, which the engine edits as it loads: none here, but for the two lines its joint skinning looks for (joints.js does that work). */
export const ShaderChunk = new Proxy({ skinnormal_vertex: 'objectNormal = vec4( skinMatrix * vec4( objectNormal, 0.0 ) ).xyz;', skinning_vertex: 'transformed = ( bindMatrixInverse * skinned ).xyz;' }, { get: (o, k) => o[k] ?? '' });

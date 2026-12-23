// Which hand-written look a material has, and so which port draws it on WebGPU. A material is known by the uniforms its GLSL patch (onBeforeCompile) or its
// ShaderMaterial brings: the patch is run once on an empty shader to collect them. The ports read those very objects, so both versions of the game follow the
// same numbers. No GPU and no three.js here: tests/webgpu.test.mjs holds it to the game's materials.
export const KINDS = { // kind -> a uniform only it has
  weather: 'uWeather', room: 'uRoomLamps', sewn: 'sWeave', gear: 'gC1', skin: 'skDetail', props: 'grainMap', horse: 'coatColor', liquid: 'uLiqNoise',
  sky: 'sunCol', flame: 'uTongue', puffs: 'uPuffI', motes: 'uSoft', edge: 'uEdge',
  ash: 'uAshBlink', // last: it lies over what he wears
};
const BY_KEY = { horse_hair: /^fine_horse_hair/ }; // known by its cache key: its patch brings no uniforms

/** The uniforms a hand-written material brings: { name: { value } }, the live objects. Pure but for the patch it calls. */
export function uniformsOf(material, renderer = null) {
  if (material.isShaderMaterial) return material.uniforms;
  const s = { uniforms: {}, vertexShader: '', fragmentShader: '' }; material.onBeforeCompile?.(s, renderer); return s.uniforms;
}

/** The ports a material needs, in the order they are put on. shader: a whole shader of its own (ShaderMaterial), which has no plain look to fall back to. plain: three's own points. */
export function kindsOf(uniforms, key = '', shader = false, plain = false) {
  const list = Object.keys(KINDS).filter((k) => KINDS[k] in uniforms && (k !== 'edge' || !('uTongue' in uniforms))); for (const [k, r] of Object.entries(BY_KEY)) if (r.test(key)) list.push(k);
  if (plain) list.push('points'); return shader && !list.length ? ['unknown'] : list;
}

// Ash on someone the cannon went off near: patches of light grey over his own colours, his cap knocked crooked, and a slow blink with his own
// lids. Drawing only.

// Soot is grey dust in patches and never a darker skin: black on a face reads as blackface. So the colour is a light grey, skin only ever gets
// the few small smudges in skin.patches (capped at skin.cover of the face), and eyes are never touched. Places are on the body at rest (m).
export const ASH = {
  color: '#a29e98', wash: 0.3, // clothes and hair: this much grey all over (less on dark cloth, so navy stays navy)
  edge: 0.2,                   // how ragged a patch's edge is, of its radius
  skin: { strength: 0.7, cover: 0.35, face: { w: 0.14, h: 0.19 }, patches: [[0.042, 1.705, 0.136, 0.022], [0, 1.712, 0.165, 0.015], [-0.035, 1.785, 0.12, 0.02], [-0.02, 1.645, 0.13, 0.016]] },
  cloth: { strength: 0.9, patches: [[0.19, 1.52, 0.04, 0.13], [-0.19, 1.53, 0.02, 0.11], [-0.08, 1.36, 0.15, 0.11], [0.1, 1.15, 0.14, 0.09], [0.02, 1.87, 0.07, 0.11], [-0.11, 0.55, 0.1, 0.11]] },
  cap: { from: 1.772, tilt: 0.34 },  // the cap, knocked crooked: what is above `from` turns by `tilt` (rad)
  lids: { wide: 0.024, tall: 0.018, meet: 0.005 }, // half the size of an eye's opening, for the slow blink
};

/** What a mesh gets: 'skin' (the body: small smudges on the face only), 'cloth' (his gear), 'hair', or null (eyes, guns, everything else). */
export function ashKind(o) { const n = o.name ?? ''; return /^body(_lod\d)?$/.test(n) ? 'skin' : /_gear$/.test(n) ? 'cloth' : /^hair/.test(n) ? 'hair' : null; }

/** The most of the face the smudges can cover (0..1), ragged edges counted at their widest. */
export function skinCover(A) { const s = A.skin, area = s.patches.reduce((t, p) => t + Math.PI * (p[3] * (1 + A.edge)) ** 2, 0); return area / ((Math.PI / 4) * s.face.w * s.face.h); }

const f = (n) => Number(n).toFixed(4);
const NOISE = 'float ashHash(vec3 p){return fract(sin(dot(p,vec3(12.99,78.23,37.72)))*43758.55);}\nfloat ashNoise(vec3 p){vec3 i=floor(p),k=fract(p);k=k*k*(3.0-2.0*k);return mix(mix(mix(ashHash(i),ashHash(i+vec3(1,0,0)),k.x),mix(ashHash(i+vec3(0,1,0)),ashHash(i+vec3(1,1,0)),k.x),k.y),mix(mix(ashHash(i+vec3(0,0,1)),ashHash(i+vec3(1,0,1)),k.x),mix(ashHash(i+vec3(0,1,1)),ashHash(i+vec3(1,1,1)),k.x),k.y),k.z);}';

/** A copy of a material with ash on it. u: this body's { uAshBlink, uAshTilt, uAshEyes }. */
export function ashed(THREE, m, kind, u, A) {
  const k = m.clone(), patches = kind === 'skin' ? A.skin.patches : kind === 'cloth' ? A.cloth.patches : [], strength = (kind === 'skin' ? A.skin : A.cloth).strength, wash = kind === 'skin' ? 0 : A.wash, c = new THREE.Color(A.color);
  const lids = kind !== 'skin' ? '' : [0, 1].map((i) => `{vec2 d=(position.xy-uAshEyes[${i}].xy)/vec2(${f(A.lids.wide)},${f(A.lids.tall)});float w=uAshBlink*(1.0-smoothstep(0.8,1.4,length(d)))*step(uAshEyes[${i}].z-0.025,position.z);float m=uAshEyes[${i}].y-${f(A.lids.meet)};transformed.y=mix(transformed.y,m,w*step(m,position.y));transformed.z=mix(transformed.z,max(transformed.z,uAshEyes[${i}].z+0.0015),w*step(m-0.005,position.y));}`).join('\n');
  const tilt = kind !== 'cloth' ? '' : `if(position.y>${f(A.cap.from)}){float c=cos(uAshTilt),s=sin(uAshTilt);vec2 q=transformed.xy-vec2(0.0,${f(A.cap.from)});transformed.xy=vec2(c*q.x-s*q.y,s*q.x+c*q.y)+vec2(0.0,${f(A.cap.from)});}`;
  const dust = patches.map((p) => `d=max(d,1.0-smoothstep(0.6,1.0,distance(vAsh,vec3(${f(p[0])},${f(p[1])},${f(p[2])}))/(${f(p[3])}*(1.0+${f(A.edge)}*(2.0*n-1.0)))));`).join('\n');
  k.onBeforeCompile = (sh, renderer) => {
    m.onBeforeCompile?.call(k, sh, renderer); Object.assign(sh.uniforms, u);
    sh.vertexShader = `varying vec3 vAsh;\nuniform float uAshBlink,uAshTilt;\nuniform vec3 uAshEyes[2];\n${sh.vertexShader}`.replace('#include <skinning_vertex>', `vAsh=position;\n${lids}\n${tilt}\n#include <skinning_vertex>`);
    sh.fragmentShader = `varying vec3 vAsh;\n${NOISE}\n${sh.fragmentShader}`.replace('#include <color_fragment>', `#include <color_fragment>\n{float n=ashNoise(vAsh*95.0),d=0.0;\n${dust}\ndiffuseColor.rgb=mix(diffuseColor.rgb,vec3(${f(c.r)},${f(c.g)},${f(c.b)}),max(d*${f(strength)}*(0.7+0.6*ashNoise(vAsh*230.0)),${f(wash)}*clamp(0.25+3.0*dot(diffuseColor.rgb,vec3(0.2126,0.7152,0.0722)),0.25,1.0)));}`);
  };
  k.customProgramCacheKey = () => `${m.customProgramCacheKey?.call(m) ?? ''}|ash-${kind}`;
  return k;
}

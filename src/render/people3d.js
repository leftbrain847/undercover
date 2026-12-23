// The cast: cartoon low-poly people in one style, built from shared boxes/spheres/capsules (no textures, no assets)
// and animated procedurally from the sim's `anim`. Pompous 1920s regime: big caps, gold braid, medals, moustaches.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const PEOPLE = {
  skin: ['#e9b48c', '#c98d64', '#a86b47', '#f0c49e', '#8d5a3b'],
  animNear: 40, // m: full animation every frame
  animFar: 90, // m: beyond this people freeze (pose kept); between, they animate every `midEvery` frames
  midEvery: 3,
  hideBeyond: 125, // m: not drawn at all (a dozen pixels tall on a phone)
  gaitAs: { crouch: 'walk', jog: 'run', sprint: 'run' }, // the far stand-in has one walk and one run cycle
  walkHz: 1.8, marchHz: 1.6, swing: 0.6, marchSwing: 0.95,
  ease: 12, // how fast drawn positions chase the sim's (1/s)
  scale: 1,
  wary: { on: true, from: 0.2, levels: [[0.2, '#f2d04a'], [0.5, '#e8862e'], [0.85, '#d6302a']], height: 2.55 }, // "!" over heads by suspicion
};

const WARY = { geo: null, mats: new Map() };
/** The "!" over a suspicious person's head; colour by suspicion level. */
function waryMark() {
  if (!WARY.geo) { const a = new THREE.BoxGeometry(0.1, 0.32, 0.1); a.translate(0, 0.22, 0); const b = new THREE.BoxGeometry(0.1, 0.1, 0.1); WARY.geo = [a, b]; }
  const g = new THREE.Group(); for (const geo of WARY.geo) g.add(new THREE.Mesh(geo)); return g;
}
export function waryColor(susp, C = PEOPLE.wary) { let c = null; for (const [at, col] of C.levels) if (susp >= at) c = col; return c; }
function waryMat(color) { if (!WARY.mats.has(color)) WARY.mats.set(color, new THREE.MeshBasicMaterial({ color })); return WARY.mats.get(color); }

// Outfits: colours of each body part plus extras. hat: cap | kepi | fedora | toque | none | beret | shako
export const OUTFITS = {
  general: { coat: '#3f5f34', trousers: '#2f4728', boots: '#1d1a17', hat: 'cap', hatColor: '#3f5f34', band: '#d8b13a', epaulettes: '#e2bd3c', sash: '#b3302c', medals: 6, moustache: true, belly: 1.25, cape: '#7a1f1f' },
  officer: { coat: '#a08a5a', trousers: '#7d6a44', boots: '#2a1d14', hat: 'cap', hatColor: '#a08a5a', band: '#b3302c', epaulettes: '#d9b23c', medals: 2, moustache: true },
  bodyguard: { coat: '#1e1f24', trousers: '#1a1b20', boots: '#111', hat: 'fedora', hatColor: '#15161a', shirt: '#e9e3d6', shades: true },
  private: { coat: '#b9a374', trousers: '#9b875e', boots: '#3a2a1c', hat: 'kepi', hatColor: '#9b875e', band: '#3f5f34', rifle: true },
  jailer: { coat: '#8d7c58', trousers: '#6f6145', boots: '#3a2a1c', hat: 'kepi', hatColor: '#5b4e36', keys: true, belly: 1.15 },
  executioner: { coat: '#7a1f1f', trousers: '#1e1f24', boots: '#111', hat: 'shako', hatColor: '#1e1f24', band: '#d8b13a', plume: '#f2f2f2', epaulettes: '#d8b13a', sword: true, moustache: true },
  prisoner: { coat: '#e7dfcf', trousers: '#6a5c4a', boots: '#4a3a2a', hat: 'none', bandage: true, sling: true, torn: true },
  cook: { coat: '#f4f1ea', trousers: '#3a3a3a', boots: '#222', hat: 'toque', hatColor: '#ffffff', apron: '#ffffff', moustache: true, belly: 1.2 },
  waiter: { coat: '#f4f1ea', vest: '#1e1f24', trousers: '#1e1f24', boots: '#111', hat: 'none', bowtie: true, tray: true, hair: '#2a1d14' },
  clerk: { coat: '#6b5a44', trousers: '#4f4334', boots: '#2a1d14', hat: 'none', glasses: true, hair: '#3a2a1c' },
  sergeant: null, // set below: the executioner's look
  civilian: { coat: '#6b5a48', trousers: '#4f4538', boots: '#2a1d14', hat: 'fedora', hatColor: '#8a7356', band: '#3a2a1c', shirt: '#efe6d2', tie: '#2f6b3a' },
  underwear: { coat: '#f4f1ea', trousers: '#e9e1cf', boots: '#e9b48c', hat: 'none', hair: '#2a1d14', bareArms: true },
  suit: { coat: '#5b6470', trousers: '#4a525c', boots: '#1d1a17', hat: 'fedora', hatColor: '#3a3f46', band: '#1e1f24', shirt: '#e9e3d6', tie: '#8a2b2b' },
};

OUTFITS.sergeant = OUTFITS.executioner;

// J's rank colours (2026-12-20): general off-white with a sash, colonel dark blue, sergeant tan, private green;
// kitchen chef > line cook, dining server > bus boy; the hero in his own 1920s clothes. Stand-ins until the
// 3D_engine uniforms land.
Object.assign(OUTFITS, {
  general: { ...OUTFITS.general, coat: '#ece6d6', trousers: '#ddd5c2', hatColor: '#ece6d6', cape: null },
  colonel: { ...OUTFITS.officer, coat: '#1f2f4f', trousers: '#18253e', hatColor: '#1f2f4f' },
  sergeant: { coat: '#c2a878', trousers: '#a88f62', boots: '#3a2a1c', hat: 'kepi', hatColor: '#a88f62', band: '#7a1f1f', epaulettes: '#8a6a2a', moustache: true, rifle: true },
  private: { ...OUTFITS.private, coat: '#4f6b3a', trousers: '#435c31', hatColor: '#435c31', band: '#2f4223' },
  chef: { ...OUTFITS.cook },
  line_cook: { ...OUTFITS.cook, hat: 'beret', hatColor: '#ffffff', belly: 1, moustache: false },
  server: { ...OUTFITS.waiter },
  bus_boy: { ...OUTFITS.waiter, vest: '#7a1f1f', bowtie: false, tray: false },
  // J (2026-12-20): hero and prisoner wear no hat; light green t-shirt and camo fatigues (data/outfits.json look)
  hero: { coat: '#a9c48a', trousers: '#6f6a44', boots: '#1d1a17', hat: 'none', hair: '#2a1d14', camo: ['#8a6f45', '#1d1a17'] },
});
OUTFITS.prisoner = { ...OUTFITS.hero, coat: '#9db582', bandage: true, sling: true, torn: true };

const G = {}; // shared geometries
function geos() {
  if (G.box) return G;
  G.box = new THREE.BoxGeometry(1, 1, 1);
  G.sphere = new THREE.SphereGeometry(1, 12, 8);
  G.cyl = new THREE.CylinderGeometry(1, 1, 1, 10);
  G.cap = new THREE.CapsuleGeometry(1, 1, 3, 8);
  G.cone = new THREE.ConeGeometry(1, 1, 10);
  return G;
}
const MATS = new Map();
export function mat(color) {
  if (!MATS.has(color)) MATS.set(color, new THREE.MeshLambertMaterial({ color }));
  return MATS.get(color);
}
function part(parent, geo, color, x, y, z, sx, sy, sz) {
  const m = new THREE.Mesh(geo, mat(color));
  m.position.set(x, y, z); m.scale.set(sx, sy, sz); parent.add(m); return m;
}
/** a pivot group (joint) at x, y, z */
function joint(parent, x, y, z) { const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); return g; }

const PERSON_MAT = { m: null };
const MERGED = new Map(); // outfit|skin -> merged geometry per joint, in traversal order

/**
 * Merge each joint's own parts into one vertex-coloured mesh: ~11 draw calls a person instead of ~35. Geometry is
 * shared by everyone wearing the same outfit with the same skin.
 */
function mergeJoints(root, key) {
  const joints = []; root.traverse((o) => { if (o.isGroup) joints.push(o); });
  const cached = MERGED.get(key), made = [];
  PERSON_MAT.m ??= new THREE.MeshLambertMaterial({ vertexColors: true });
  joints.forEach((j, i) => {
    const parts = j.children.filter((c) => c.isMesh);
    if (!parts.length) { made.push(null); return; }
    let geo = cached?.[i];
    if (!geo) {
      const geos = parts.map((m) => {
        m.updateMatrix(); const g = m.geometry.clone().applyMatrix4(m.matrix); g.deleteAttribute('uv');
        const c = m.material.color, n = g.attributes.position.count, col = new Float32Array(n * 3);
        for (let k = 0; k < n; k++) { col[k * 3] = c.r; col[k * 3 + 1] = c.g; col[k * 3 + 2] = c.b; }
        g.setAttribute('color', new THREE.BufferAttribute(col, 3));
        return g.index ? g.toNonIndexed() : g;
      });
      geo = mergeGeometries(geos, false); geo.computeBoundingSphere();
    }
    made.push(geo);
    for (const m of parts) j.remove(m);
    const mesh = new THREE.Mesh(geo, PERSON_MAT.m); mesh.name = 'body'; j.add(mesh);
  });
  if (!cached) MERGED.set(key, made);
}

/** Build one person. Returns { root, j (joints), outfit }. Faces +z. Feet at y = 0. */
export function makePerson(outfitKey, seed = 0) {
  const skinIx = seed % PEOPLE.skin.length, root = buildPerson(outfitKey, skinIx);
  mergeJoints(root, `${outfitKey}|${skinIx}`);
  return root;
}

function buildPerson(outfitKey, seed) {
  const O = OUTFITS[outfitKey] ?? OUTFITS.suit, g = geos(), skin = PEOPLE.skin[seed % PEOPLE.skin.length];
  const root = new THREE.Group(), body = joint(root, 0, 0, 0), b = O.belly ?? 1;
  const hips = joint(body, 0, 0.95, 0);
  const torso = joint(hips, 0, 0, 0);
  part(torso, g.cap, O.coat, 0, 0.33, 0, 0.21 * b, 0.28, 0.15 * b);
  part(torso, g.box, O.trousers, 0, 0.02, 0, 0.4 * Math.min(b, 1.1), 0.16, 0.26 * Math.min(b, 1.1));
  if (O.shirt) part(torso, g.box, O.shirt, 0, 0.5, 0.12 * b, 0.12, 0.22, 0.04);
  if (O.tie) part(torso, g.box, O.tie, 0, 0.45, 0.14 * b, 0.05, 0.22, 0.03);
  if (O.vest) part(torso, g.box, O.vest, 0, 0.36, 0.03, 0.4 * b, 0.36, 0.28 * b);
  if (O.bowtie) part(torso, g.box, '#1e1f24', 0, 0.6, 0.14, 0.12, 0.05, 0.04);
  if (O.apron) part(torso, g.box, O.apron, 0, 0.1, 0.16 * b, 0.34, 0.5, 0.03);
  if (O.sash) { const s = part(torso, g.box, O.sash, 0, 0.36, 0, 0.46 * b, 0.07, 0.32 * b); s.rotation.z = 0.6; }
  for (let i = 0; i < (O.medals ?? 0); i++) part(torso, g.sphere, i % 2 ? '#d8b13a' : '#c9c9c9', -0.12 + (i % 3) * 0.05 + 0.02, 0.5 - Math.floor(i / 3) * 0.06, 0.15 * b + 0.01, 0.022, 0.022, 0.012);
  if (O.keys) part(torso, g.cyl, '#c9a74a', 0.2, -0.02, 0.1, 0.05, 0.02, 0.05);
  if (O.camo) for (let i = 0; i < 6; i++) part(torso, g.box, O.camo[i % 2], (i % 3 - 1) * 0.11, -0.02 + (i > 2 ? 0.05 : -0.04), 0.13 - (i % 2) * 0.26, 0.09, 0.05, 0.01);
  if (O.torn) part(torso, g.box, '#c96a5a', 0.08, 0.3, 0.155, 0.08, 0.05, 0.01);
  if (O.cape) part(torso, g.box, O.cape, 0, 0.3, -0.17 * b, 0.44 * b, 0.62, 0.03);
  // head
  const neck = joint(torso, 0, 0.68, 0);
  const head = joint(neck, 0, 0.18, 0);
  part(head, g.sphere, skin, 0, 0, 0, 0.17, 0.19, 0.17);
  part(head, g.sphere, skin, 0, -0.01, 0.16, 0.035, 0.04, 0.04); // nose
  for (const s of [-1, 1]) part(head, g.sphere, '#1a1410', s * 0.06, 0.04, 0.155, 0.018, 0.022, 0.01);
  if (O.moustache) for (const s of [-1, 1]) { const m = part(head, g.cap, '#2a1d14', s * 0.05, -0.06, 0.16, 0.018, 0.05, 0.018); m.rotation.z = s * 1.2; }
  if (O.shades) part(head, g.box, '#111', 0, 0.04, 0.16, 0.2, 0.05, 0.02);
  if (O.glasses) for (const s of [-1, 1]) part(head, g.cyl, '#333', s * 0.06, 0.04, 0.16, 0.04, 0.01, 0.04).rotation.x = Math.PI / 2;
  if (O.hair) part(head, g.sphere, O.hair, 0, 0.06, -0.02, 0.175, 0.15, 0.17);
  if (O.bandage) { part(head, g.cyl, '#f2efe8', 0, 0.08, 0, 0.18, 0.06, 0.18); part(head, g.sphere, '#c94a3a', 0.1, 0.09, 0.12, 0.025, 0.025, 0.02); }
  const hat = O.hat, hc = O.hatColor ?? '#333';
  if (hat === 'cap') { part(head, g.cyl, hc, 0, 0.15, 0, 0.2, 0.1, 0.2); part(head, g.cyl, O.band ?? '#222', 0, 0.12, 0, 0.18, 0.04, 0.18); part(head, g.box, '#1a1a1a', 0, 0.1, 0.15, 0.24, 0.02, 0.12); if (outfitKey === 'general') { part(head, g.cyl, hc, 0, 0.22, -0.01, 0.24, 0.06, 0.26); part(head, g.sphere, O.band, 0, 0.17, 0.2, 0.05, 0.05, 0.02); } }
  if (hat === 'kepi') { part(head, g.cyl, hc, 0, 0.17, -0.01, 0.16, 0.16, 0.16).rotation.x = -0.12; part(head, g.box, '#1a1a1a', 0, 0.1, 0.15, 0.2, 0.02, 0.1); part(head, g.cyl, O.band ?? '#222', 0, 0.11, 0, 0.175, 0.03, 0.175); }
  if (hat === 'fedora') { part(head, g.cyl, hc, 0, 0.12, 0, 0.28, 0.02, 0.28); part(head, g.cyl, hc, 0, 0.2, 0, 0.16, 0.15, 0.16); part(head, g.cyl, O.band ?? '#111', 0, 0.15, 0, 0.165, 0.04, 0.165); }
  if (hat === 'toque') { part(head, g.cyl, hc, 0, 0.2, 0, 0.17, 0.12, 0.17); part(head, g.sphere, hc, 0, 0.34, 0, 0.22, 0.14, 0.22); }
  if (hat === 'shako') { part(head, g.cyl, hc, 0, 0.27, 0, 0.17, 0.32, 0.17); part(head, g.cyl, O.band, 0, 0.13, 0, 0.18, 0.04, 0.18); part(head, g.cap, O.plume, 0, 0.5, 0.06, 0.04, 0.12, 0.04); }
  // arms: shoulder -> elbow
  const arm = (s) => {
    const sh = joint(torso, s * (0.25 * b), 0.58, 0);
    part(sh, g.cap, O.coat, 0, -0.15, 0, 0.065, 0.16, 0.065);
    if (O.epaulettes) part(sh, g.box, O.epaulettes, 0, 0.03, 0, 0.13, 0.04, 0.12);
    const el = joint(sh, 0, -0.32, 0);
    part(el, g.cap, O.coat, 0, -0.13, 0, 0.06, 0.13, 0.06);
    const hand = part(el, g.sphere, skin, 0, -0.3, 0, 0.055, 0.06, 0.055);
    return { sh, el, hand };
  };
  const L = arm(1), R = arm(-1);
  if (O.sling) { part(L.el, g.box, '#f2efe8', 0, -0.15, 0.04, 0.14, 0.3, 0.06); }
  if (O.tray) { const t = part(L.el, g.cyl, '#c9c9c9', 0, -0.32, 0.12, 0.22, 0.015, 0.22); t.userData.tray = true; }
  if (O.sword) part(R.el, g.box, '#d0d4d8', 0, -0.6, 0.06, 0.03, 0.75, 0.05);
  // legs: hip -> knee
  const leg = (s) => {
    const hp = joint(hips, s * 0.11, 0, 0);
    part(hp, g.cap, O.trousers, 0, -0.22, 0, 0.085, 0.2, 0.085);
    const kn = joint(hp, 0, -0.47, 0);
    part(kn, g.cap, O.trousers, 0, -0.2, 0, 0.075, 0.18, 0.075);
    if (O.camo) { part(hp, g.box, O.camo[0], 0.02 * s, -0.2, 0.07, 0.08, 0.1, 0.03); part(kn, g.box, O.camo[1], -0.02 * s, -0.12, 0.065, 0.07, 0.07, 0.03); part(hp, g.box, O.camo[1], -0.03 * s, -0.32, -0.07, 0.07, 0.08, 0.03); }
    part(kn, g.box, O.boots, 0, -0.44, 0.05, 0.13, 0.1, 0.26);
    return { hp, kn };
  };
  const LL = leg(1), RL = leg(-1);
  // props held: a rifle (privates carry it on the back; aim brings it to the shoulder)
  let rifle = null;
  if (O.rifle) { rifle = joint(torso, 0.12, 0.35, -0.18); rifle.rotation.z = 0.5; part(rifle, g.box, '#5a3d24', 0, 0, 0, 0.05, 0.95, 0.05); part(rifle, g.box, '#333', 0, 0.45, 0, 0.025, 0.4, 0.025); }
  root.userData.j = { body, hips, torso, neck, head, L, R, LL, RL, rifle, rest: { rifle: rifle && { p: rifle.position.clone(), r: rifle.rotation.clone() } } };
  root.userData.outfit = outfitKey;
  return root;
}

/** Pose a person for an animation at time t (s). Pure transforms on the joints. */
export function pose(root, anim, t, C = PEOPLE) {
  const j = root.userData.j;
  const reset = () => {
    j.body.position.set(0, 0, 0); j.body.rotation.set(0, 0, 0); j.hips.position.y = 0.95; j.torso.rotation.set(0, 0, 0);
    j.head.rotation.set(0, 0, 0);
    for (const a of [j.L, j.R]) { a.sh.rotation.set(0, 0, 0); a.el.rotation.set(0, 0, 0); }
    for (const l of [j.LL, j.RL]) { l.hp.rotation.set(0, 0, 0); l.kn.rotation.set(0, 0, 0); }
    if (j.rifle) { j.rifle.position.copy(j.rest.rifle.p); j.rifle.rotation.copy(j.rest.rifle.r); }
  };
  reset(); anim = C.gaitAs[anim] ?? anim;
  if (anim === 'walk' || anim === 'march' || anim === 'run') {
    const march = anim === 'march', hz = anim === 'run' ? C.walkHz * 1.5 : march ? C.marchHz : C.walkHz;
    const ph = t * hz * Math.PI * 2, sw = (march ? C.marchSwing : C.swing) * (anim === 'run' ? 1.3 : 1);
    j.LL.hp.rotation.x = Math.sin(ph) * sw * (march ? 0.7 : 0.6); j.RL.hp.rotation.x = -Math.sin(ph) * sw * (march ? 0.7 : 0.6);
    j.LL.kn.rotation.x = Math.max(0, -Math.sin(ph)) * (march ? 0.2 : 0.7); j.RL.kn.rotation.x = Math.max(0, Math.sin(ph)) * (march ? 0.2 : 0.7);
    if (!march) { j.L.sh.rotation.x = -Math.sin(ph) * sw * 0.7; j.R.sh.rotation.x = Math.sin(ph) * sw * 0.7; j.L.el.rotation.x = -0.3; j.R.el.rotation.x = -0.3; }
    else { j.L.sh.rotation.x = -Math.sin(ph) * 0.9; j.R.sh.rotation.x = 0; j.R.el.rotation.x = 0; j.torso.rotation.x = -0.06; j.head.rotation.x = -0.1; }
    j.hips.position.y = 0.95 + Math.abs(Math.cos(ph)) * 0.04;
    if (anim === 'run') j.torso.rotation.x = 0.2;
  } else if (anim === 'sit') {
    j.hips.position.y = 0.5; for (const l of [j.LL, j.RL]) { l.hp.rotation.x = -1.5; l.kn.rotation.x = 1.5; }
    j.L.sh.rotation.x = -0.5; j.R.sh.rotation.x = -0.5; j.L.el.rotation.x = -0.6; j.R.el.rotation.x = -0.6;
  } else if (anim === 'smoke') {
    const k = (Math.sin(t * 0.8) + 1) / 2;
    j.R.sh.rotation.x = -0.4 - k * 0.6; j.R.sh.rotation.z = 0.3; j.R.el.rotation.x = -1.6 - k * 0.6;
    j.L.sh.rotation.z = 0.15; j.head.rotation.x = -k * 0.15;
  } else if (anim === 'aim') {
    j.R.sh.rotation.x = -1.5; j.R.sh.rotation.y = -0.3; j.L.sh.rotation.x = -1.4; j.L.sh.rotation.y = 0.6; j.L.el.rotation.x = -0.3;
    if (j.rifle) { j.rifle.position.set(-0.05, 0.52, 0.35); j.rifle.rotation.set(Math.PI / 2, 0, 0); }
  } else if (anim === 'down') {
    j.body.rotation.x = -Math.PI / 2; j.body.position.set(0, 0.17, -0.9);
  } else if (anim === 'climb') {
    const k = (Math.sin(t * 6) + 1) / 2; j.L.sh.rotation.x = -2.6 - k * 0.3; j.R.sh.rotation.x = -2.6 + k * 0.3;
    j.LL.hp.rotation.x = -1.2 * k; j.LL.kn.rotation.x = 1.2 * k; j.RL.hp.rotation.x = -1.2 * (1 - k); j.RL.kn.rotation.x = 1.2 * (1 - k);
  } else if (anim === 'drag') {
    j.torso.rotation.x = 0.4; j.L.sh.rotation.x = -0.8; j.R.sh.rotation.x = -0.8;
    const ph = t * C.walkHz * Math.PI; j.LL.hp.rotation.x = Math.sin(ph) * 0.3; j.RL.hp.rotation.x = -Math.sin(ph) * 0.3;
  } else { // idle: breathe, and pompous ranks stand chest-out with hands behind the back
    const br = Math.sin(t * 1.6) * 0.02; j.torso.rotation.x = br - (root.userData.outfit === 'general' ? 0.08 : 0);
    if (['general', 'colonel', 'officer', 'bodyguard'].includes(root.userData.outfit)) { j.L.sh.rotation.x = 0.35; j.R.sh.rotation.x = 0.35; j.L.el.rotation.x = -0.9; j.R.el.rotation.x = -0.9; j.L.sh.rotation.z = -0.15; j.R.sh.rotation.z = 0.15; }
    if (['waiter', 'server'].includes(root.userData.outfit)) { j.L.sh.rotation.x = -0.3; j.L.el.rotation.x = -1.4; }
  }
}

/** Draw the sim's people: makes, moves, poses and frees figures by id. Distant people skip animation. */
export function createCrowd(scene, C = PEOPLE) {
  const figs = new Map(); let frame = 0;
  const stats = { drawn: 0, animated: 0, frozen: 0 };
  function sync(people, eye, dt, t) {
    frame++; stats.drawn = stats.animated = stats.frozen = 0;
    const seen = new Set();
    for (const p of people) {
      seen.add(p.id);
      let f = figs.get(p.id);
      if (!f || f.root.userData.outfit !== p.outfit) {
        if (f) scene.remove(f.root);
        const root = makePerson(p.outfit, hashId(p.id)); root.position.set(p.x, 0, p.z);
        f = { root, x: p.x, z: p.z, h: p.heading, phase: (hashId(p.id) % 100) / 37 };
        figs.set(p.id, f); scene.add(root);
      }
      const k = p.snap ? 1 : Math.min(1, dt * C.ease); // snap: someone an accident is throwing about
      f.x += (p.x - f.x) * k; f.z += (p.z - f.z) * k;
      let dh = p.heading - f.h; dh = Math.atan2(Math.sin(dh), Math.cos(dh)); f.h += dh * k;
      const d = Math.hypot(f.x - eye.x, f.z - eye.z), visible = !p.hidden && d < C.hideBeyond;
      f.root.visible = visible;
      if (!visible) continue;
      stats.drawn++;
      f.root.position.set(f.x, p.y ?? 0, f.z); f.root.rotation.set(p.pitch ?? 0, f.h, p.roll ?? 0, 'YXZ');
      const col = C.wary.on && p.alive && p.conscious ? waryColor(p.suspicion ?? 0, C.wary) : null; // the game turns this off: stage.js draws its own marker (3D_engine overhead.js)
      if (col && !f.wary) { f.wary = waryMark(); f.wary.position.y = C.wary.height; f.root.add(f.wary); }
      if (f.wary) { f.wary.visible = !!col; if (col) { for (const m of f.wary.children) m.material = waryMat(col); f.wary.rotation.y = -f.h + t * 2; } }
      const anim = !p.alive || !p.conscious ? 'down' : p.anim;
      const animate = d < C.animNear || (d < C.animFar && (frame + f.phase * 10 | 0) % C.midEvery === 0) || anim !== f.anim;
      if (animate) { pose(f.root, anim, t + f.phase, C); f.anim = anim; stats.animated++; } else stats.frozen++;
    }
    for (const [id, f] of figs) if (!seen.has(id)) { scene.remove(f.root); figs.delete(id); }
    return stats;
  }
  return { sync, figs, stats };
}

export function hashId(id) { let h = 2166136261; for (const c of String(id)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }

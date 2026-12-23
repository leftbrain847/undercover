import { crowdSkin } from '../../vendor/3d_engine/crowd_skin.js';
import { SIM } from '../sim/config.js';
import { takedown, brokenReel, TAKEDOWNS } from '../../vendor/3d_engine/takedowns.js';
import { wallMove } from '../../vendor/3d_engine/moves.js';
import { gunAction } from '../../vendor/3d_engine/gun_moves.js';

// Which 3D_engine outfit each sim outfit key wears (docs/decisions/sim_interface.md): the 1924 kit's uniform cuts and
// staff cuts, with J's rank colours. Pure data and lookups, no three.js, so tests can check every key.
// Keys mapped to null keep the stand-in look (people3d.js) until the engine's own outfit for them lands.
export const UNIFORM_MAP = {
  // J's rank colours (2026-12-20): general off-white + sash, colonel dark blue, sergeant tan, private green
  general: { set: 'uniforms', cut: 'general', cutPatch: { sash: true }, colors: { primary: '#ece6d6', secondary: '#ddd5c2', accent: '#a3322a', metal: '#c9a23a', leather: '#1b1a19' }, rank: 'generalissimo' },
  colonel: { set: 'uniforms', cut: 'cadet', cutPatch: { gloves: false }, palette: 'navy', rank: 'colonel' },
  sergeant: { set: 'uniforms', cut: 'field', cutPatch: { gloves: false }, colors: { primary: '#c2a878', secondary: '#a88f62', accent: '#7a1f1f', metal: '#c9a23a', leather: '#3a2a1c' }, rank: 'sergeant' },
  private: { set: 'uniforms', cut: 'field', cutPatch: { gloves: false }, colors: { primary: '#4f6b3a', secondary: '#435c31', accent: '#2f4223', metal: '#5a6670', leather: '#1b1a19' }, rank: 'private' },
  // the restaurant: kitchen (chef > line cook) and dining room (server > bus boy)
  chef: { set: 'staff', cut: 'chef', palette: 'kitchen' },
  line_cook: { set: 'staff', cut: 'kitchen_hand', palette: 'kitchen_plain' },
  server: { set: 'staff', cut: 'waiter', palette: 'dining' },
  bus_boy: { set: 'staff', cut: 'runner', palette: 'dining_plain' },
  // the hero's fatigues and the prisoner's worn ones (3D_engine kits/1924 uniforms.fatigues, palettes fatigues / prisoner)
  hero: { set: 'uniforms', group: 'fatigues', cut: 'fatigues', palette: 'fatigues' },
  prisoner: { set: 'uniforms', group: 'fatigues', cut: 'prisoner', palette: 'prisoner' },
  underwear: null, // drawn in the engine's underwearOutfit() (figures3d.js FIG3D.underwearKey)
};

/** The engine outfit inputs for a sim outfit key: { cut, colors, rank } from the kit's data, or null (stand-in). */
export function engineOutfitOf(key, kit, M = UNIFORM_MAP) {
  const m = M[key]; if (!m) return null;
  const set = kit[m.set]; const base = set?.[m.group ?? 'cuts']?.[m.cut]; if (!base) return null; // group: the set's cut table (cuts, or uniforms' fatigues)
  const cut = m.cutPatch ? { ...base, ...m.cutPatch } : base;
  const colors = m.colors ?? set.palettes[m.palette ?? cut.palette];
  const rank = m.rank ? set.ranks?.[m.rank] : undefined;
  return { cut, colors, rank };
}

/**
 * What the player's timed actions play (3D_engine takedowns.js): id -> { action, place? }. A tackle is the engine's
 * paired takedown (from behind, or the front, by where you come from); the victim's part plays where he stands and the
 * player is placed in the pair. Dragging: the player `drag`, the body `dragged`. Taking an outfit, hiding a body and
 * freeing the prisoner play their short clips. me: the drawn player (busy, carrying); people: drawn people by id.
 */
export function scriptedActions(me, byId, td = takedown) {
  const out = new Map(), b = me.busy, victim = b?.targetId ? byId.get(b.targetId) : null;
  if (b && (b.type === 'knockout' || b.type === 'eliminate') && victim) {
    const t = td(me, victim);
    out.set(me.id, { action: t.a.action, place: t.a }); out.set(victim.id, { action: t.b.action, fall: t.b.action });
  } else if (b?.type === 'struggle' && victim) { // he saw it coming: face to face, and he throws you back
    const v = { ...victim, heading: Math.atan2(me.x - victim.x, me.z - victim.z) }, t = td(me, v, { kind: 'takedown_broken' }), back = brokenReel(b.progress) * ((b.reel ?? TAKEDOWNS.broken.reel) / TAKEDOWNS.broken.reel);
    out.set(me.id, { action: t.a.action, place: { ...t.a, x: t.a.x + Math.sin(v.heading) * back, z: t.a.z + Math.cos(v.heading) * back } }); out.set(victim.id, { action: t.b.action, place: t.b });
  } else if (b && C_BUSY[b.type]) out.set(me.id, { action: C_BUSY[b.type] });
  else if (me.carrying) { out.set(me.id, { action: 'drag' }); if (byId.has(me.carrying)) out.set(me.carrying, { action: 'dragged' }); }
  return out;
}
const C_BUSY = { take_outfit: 'change_outfit', hide_body: 'hide_body', free: 'untie', vault: wallMove(SIM.vault.wallHeight)?.action ?? 'vault' }; // the wall's engine clip (climb_140 for the 1.5 m terrace wall)

/** The engine motion action for a sim person: { action, params }. scripted: scriptedActions(); fell: the fall he played. */
export function motionFor(p, scripted = null, fell = null, C = MOTION_MAP) {
  const sc = scripted?.get(p.id); if (sc) return { action: sc.action };
  if (p.anim === 'climb' && p.action) return { action: p.action }; // the opening's wall climb (intro.js): an engine climb clip
  if (!p.alive || !p.conscious || p.anim === 'down') return { action: fell ?? C.down };
  if (p.seized || p.anim === 'seized') return { action: 'idle' }; // held: his takedown part comes from scriptedActions
  const speed = C.speed[p.anim];
  if (p.gun && p.gun.state !== 'stow') return { action: gunAction(C.hold[p.gun.kind] ?? 'long', p.gun.state === 'ready' ? 'ready' : 'aim', speed ?? 0), params: speed ? { speed } : undefined }; // a gun in his hands
  if (speed && p.anim === 'crouch') return { action: 'crouch_walk', params: { speed } }; // the engine's crouch-walk (3D_engine moves.js)
  if (speed) return { action: 'move', params: { speed } };
  if (p.talking) return { action: 'talk' };
  return { action: C.stand[p.anim] ?? (p.anim === 'idle' ? C.idleBy[p.role] : null) ?? 'idle' };
}

export const MOTION_MAP = {
  hold: { rifle: 'long', pistol: 'hand' },
  // standing about (3D_engine stand_moves.js), by the sim's anim; an idle guard stands at ease
  stand: { sit: 'sit', smoke: 'smoke', work: 'work_counter', serve: 'hold_tray', look: 'look_round' },
  idleBy: { guard: 'guard_ease', bodyguard: 'guard_ease', target: 'guard_ease', executioner: 'guard_ease', jailer: 'guard_ease' },
  down: 'td_fall_forward', // someone found down with no takedown seen (loaded in on the ground): face down
  // m/s fed to the engine's locomotion 'move' blend (3D_engine locomotion.js): the sim's own speeds, so the feet match
  // the ground covered. People: SIM.speed by anim. The player: SIM.gaits by `player.gait`, dragging at the carry speed.
  speed: { walk: SIM.speed.walk, march: SIM.speed.march, run: SIM.speed.run, drag: SIM.speed.playerCarrying,
    ...Object.fromEntries(SIM.gaits.map((g) => [g.name, g.speed])) }, // crouch, walk, jog, sprint
};

/** A person's skin: { skin, skinTint } for makeFigure, from the engine's one shared tan range (crowd_skin.js). The id is the only input: no tone belongs to a side, rank or role (J, #13). */
export function skinFor(id, C = crowdSkin) { const k = C(id); return { skin: k.skin, skinTint: k.tint, t: k.t }; }

/** How each kind of person walks when he is only walking (3D_engine gait_styles.js): role, or how he moves in the sim -> the walk's name. Townsfolk draw one by id. */
export const WALKS = { march: 'march', roles: { target: 'stroll', prisoner: 'limp' }, outfits: { chef: 'tired', line_cook: 'tired' }, folk: ['move', 'stroll', 'move', 'hurry', 'old', 'move'], upTo: 1.7 }; // upTo: m/s; faster than this everyone just goes
/** The walk for a person whose motion is a plain 'move'; anything else comes back as it is. n: a number from his id. Pure. */
export function styled(m, p, n = 0, C = WALKS) {
  if (m.action !== 'move' || !(m.params?.speed <= C.upTo) || p.id === 'player') return m;
  const w = p.anim === 'march' ? C.march : p.role ? C.outfits[p.outfit] ?? C.roles[p.role] : C.folk[n % C.folk.length]; return w && w !== 'move' ? { action: w, params: { ...m.params } } : m;
}

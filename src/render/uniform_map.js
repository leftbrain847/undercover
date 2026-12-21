// Which 3D_engine outfit each sim outfit key wears (docs/decisions/sim_interface.md): the 1924 kit's uniform cuts and
// staff cuts, with J's rank colours. Pure data and lookups, no three.js, so tests can check every key.
// Keys mapped to null keep the stand-in look (people3d.js) until the engine's own outfit for them lands.
export const UNIFORM_MAP = {
  // J's rank colours (2026-12-20): general off-white + sash, colonel dark blue, sergeant tan, private green
  general: { set: 'uniforms', cut: 'general', cutPatch: { sash: true }, colors: { primary: '#ece6d6', secondary: '#ddd5c2', accent: '#a3322a', metal: '#c9a23a', leather: '#1b1a19' }, rank: 'generalissimo' },
  colonel: { set: 'uniforms', cut: 'cadet', palette: 'navy', rank: 'colonel' },
  sergeant: { set: 'uniforms', cut: 'field', colors: { primary: '#c2a878', secondary: '#a88f62', accent: '#7a1f1f', metal: '#c9a23a', leather: '#3a2a1c' }, rank: 'sergeant' },
  private: { set: 'uniforms', cut: 'field', colors: { primary: '#4f6b3a', secondary: '#435c31', accent: '#2f4223', metal: '#5a6670', leather: '#1b1a19' }, rank: 'private' },
  // the restaurant: kitchen (chef > line cook) and dining room (server > bus boy)
  chef: { set: 'staff', cut: 'chef', palette: 'kitchen' },
  line_cook: { set: 'staff', cut: 'kitchen_hand', palette: 'kitchen_plain' },
  server: { set: 'staff', cut: 'waiter', palette: 'dining' },
  bus_boy: { set: 'staff', cut: 'runner', palette: 'dining_plain' },
  // waiting on the engine's fatigues and prisoner outfits
  hero: null,
  prisoner: null,
  underwear: null,
};

/** The engine outfit inputs for a sim outfit key: { cut, colors, rank } from the kit's data, or null (stand-in). */
export function engineOutfitOf(key, kit, M = UNIFORM_MAP) {
  const m = M[key]; if (!m) return null;
  const set = kit[m.set]; const base = set?.cuts?.[m.cut]; if (!base) return null;
  const cut = m.cutPatch ? { ...base, ...m.cutPatch } : base;
  const colors = m.colors ?? set.palettes[m.palette ?? cut.palette];
  const rank = m.rank ? set.ranks?.[m.rank] : undefined;
  return { cut, colors, rank };
}

/** The engine motion action for a sim person: { action, params }. */
export function motionFor(p, C = MOTION_MAP) {
  if (!p.alive || !p.conscious || p.anim === 'down' || p.anim === 'seized' || p.seized) return { action: C.down };
  if (p.busy?.type === 'knockout' || p.busy?.type === 'eliminate') return { action: C.tackle };
  const speed = C.speed[p.anim];
  if (speed) return { action: 'run', params: { speed } };
  return { action: 'idle' };
}

export const MOTION_MAP = {
  tackle: 'tk_behind', // football kit's paired tackle from behind; the engine's takedown set replaces it once merged
  down: 'fall_forward', // the victim goes down on the belly
  speed: { walk: 1.3, march: 1.4, drag: 0.9, run: 4.2 }, // m/s fed to the locomotion blend
};

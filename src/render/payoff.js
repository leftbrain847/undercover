// The payoff shot (J, 2026-12-23): when an accident springs and takes somebody, cut to him for a few slow seconds, then back to the view you had.
// One system, driven by PAYOFF.shots: a new accident needs an entry there (and, if anything moves, one in falls.js).
// The player is safe while it plays: the sim is not ticked, sent nothing and logs nothing, so nobody can spot, chase, aim or shoot, and sim.rewind()
// still gives the same run. The director here is pure (tests drive it); createPayoffScreen is the letterbox and the tap that skips.
import DAY from '../../data/day.json' with { type: 'json' };

export const PAYOFF = {
  seconds: 3,            // how long a shot lasts
  slow: 0.6,             // animation seconds per real second inside it (falls.js ages, and everyone's motion)
  pinAheadMin: 1.5,      // game minutes before a loosened thing's event that its room is asked for and kept (streaming.js)
  storageKey: 'undercover.payoff', on: true, // the pause sheet's switch, saved on this device
  bars: 0.075,           // the letterbox: each bar, share of the screen's height
  // per accident. anchor: what camera and look are measured from, as [right, up, out]:
  //   'door'  the building's street door (out: into the street)    'room' a drawn room's own frame    'line' half way from a town object to the victims (out: toward them)
  // room: the sim room the view is in (null: outdoors). stream: what must be built to show it. fit: m of margin, pulls the camera sideways until the whole line is on screen.
  shots: {
    balcony_rail: { anchor: 'door', place: 'hill', room: null, camera: [0.9, 0.6, 9.6], look: [0.1, 2.3, 2.3], fov: 58 },
    chandelier: { anchor: 'room', key: 'dining', room: 'dining_room', stream: ['room:dining', 'room:hall', 'baked:dining'], need: 'room:dining', camera: [0.9, 1.75, 2.7], look: [0, 1.45, -1.3], fov: 60 },
    cannon: { anchor: 'line', object: 'salute_cannon', room: null, camera: [9, 2.3, -1.2], look: [0, 1.1, 0], fov: 50, fit: 1.2 },
  },
};

/** A spot in an anchor's frame ([right, up, out] from { x, y, z, heading }) in the world: [x, y, z]. */
export function inFrame(a, [right, up, out]) { const s = Math.sin(a.heading), c = Math.cos(a.heading); return [a.x + c * right + s * out, a.y + up, a.z - s * right + c * out]; }

/** The camera for a shot: { pos, at, fov }. anchor: { x, y, z, heading, span? }; aspect: the screen's width / height. */
export function shotCamera(id, anchor, aspect = 0.5, C = PAYOFF) {
  const q = C.shots[id]; let [right, up, out] = q.camera;
  if (q.fit != null && anchor.span) right = Math.sign(right || 1) * Math.max(Math.abs(right), (anchor.span / 2 + q.fit) / (Math.tan((q.fov * Math.PI) / 360) * aspect));
  return { pos: inFrame(anchor, [right, up, out]), at: inFrame(anchor, q.look), fov: q.fov };
}

/**
 * Where a shot is measured from. world: { door(place), room(key), object(id), ground(x, z) }; felled: who it took, from where (sim state.felled).
 */
export function shotAnchor(id, world, felled = [], C = PAYOFF) {
  const q = C.shots[id];
  if (q.anchor === 'door') { const d = world.door(q.place); return { x: d.x, y: world.ground(d.x, d.z), z: d.z, heading: d.heading }; }
  if (q.anchor === 'room') { const f = world.room(q.key); return { x: f.x, y: f.y ?? 0, z: f.z, heading: f.turn }; }
  const o = world.object(q.object), v = felled.map((e) => e.from), to = v.length ? { x: v.reduce((s, p) => s + p.x, 0) / v.length, z: v.reduce((s, p) => s + p.z, 0) / v.length } : { x: o.x, z: o.z + 1 };
  const x = (o.x + to.x) / 2, z = (o.z + to.z) / 2; return { x, y: world.ground(x, z), z, heading: Math.atan2(to.x - o.x, to.z - o.z), span: Math.hypot(to.x - o.x, to.z - o.z) };
}

/** The state to draw while the camera is away: the same run, looked at from the victim. The hero is not in it (main.js hides him and what he carries). */
export function viewFrom(s, id, anchor, C = PAYOFF) {
  const q = C.shots[id], at = q.room ? { x: 0, z: 0 } : null;
  return { ...s, player: { ...s.player, x: anchor.x, z: anchor.z, room: q.room, at, gun: null, hiding: null, carrying: null, busy: null, gait: null } };
}

/** The pause sheet's switch: on by default, saved on this device. */
export function createPayoffSwitch(store, C = PAYOFF) {
  let on = C.on; try { const v = store?.getItem(C.storageKey); if (v != null) on = v === '1'; } catch { /* blocked storage: this session only */ }
  return { get on() { return on; }, set(v) { on = !!v; try { store?.setItem(C.storageKey, on ? '1' : '0'); } catch { /* as above */ } } };
}

/**
 * The director. Call tick() in place of sim.tick(): while a shot plays it leaves the sim alone and hands back the held state.
 * enabled(): the switch. ready(id): can it be shown (else it is skipped). pin(ids, on): keep these streamed. onEnd(id): the shot is over or skipped.
 */
export function createPayoff({ sim, enabled = () => true, ready = () => true, pin = () => {}, onEnd = () => {}, accidents = DAY.accidents, C = PAYOFF }) {
  const seen = new Set(sim.state.sprung ?? []), pinned = new Set(); let shot = null;
  const held = () => ({ ...sim.state, shots: [], noises: [], talks: [] });
  const keep = (id, on) => { const ids = C.shots[id]?.stream; if (!ids || pinned.has(id) === on) return; if (on) pinned.add(id); else pinned.delete(id); pin(ids, on); };
  const end = () => { if (!shot) return; const { id } = shot; shot = null; keep(id, false); onEnd(id); };
  const ahead = (s) => { for (const a of accidents ?? []) { const e = s.timeline.events.find((q) => q.id === a.event); keep(a.id, shot?.id === a.id || enabled() && !!e && (s.sabotaged ?? []).includes(a.id) && e.at - s.clockMin <= C.pinAheadMin); } };
  return {
    get shot() { return shot; },
    skip: end,
    /** dt: game seconds for the sim (already at the game's speed); realDt: seconds on the clock. */
    tick(dt, realDt = dt) {
      if (shot) { shot.t += realDt; if (shot.t < C.seconds) return held(); end(); return held(); }
      const s = sim.tick(dt), fresh = (s.sprung ?? []).filter((id) => !seen.has(id));
      seen.clear(); for (const id of s.sprung ?? []) seen.add(id); // a rewind takes it back out, and it can play again
      const id = fresh.find((k) => C.shots[k] && s.felled?.[k]?.length); // somebody has to be under it: a miss gets none
      if (id && !s.over && enabled() && ready(id)) { shot = { id, t: 0, felled: s.felled[id] }; keep(id, true); }
      ahead(s);
      return s;
    },
  };
}

const CSS = `
#payoff{position:fixed;inset:0;z-index:4;display:none;touch-action:none;-webkit-user-select:none;user-select:none}
#payoff i{position:absolute;left:0;right:0;background:#000}
#payoff i:first-child{top:0}#payoff i:last-child{bottom:0}
body.payoff #hud > :not(.sheet){visibility:hidden}
`;

/** The letterbox, and the tap (or key) that skips. The touch ends here: it fires nothing and moves nobody. -> { show(on) } */
export function createPayoffScreen(onSkip, C = PAYOFF, doc = document) {
  const style = doc.createElement('style'); style.textContent = CSS; doc.head.appendChild(style);
  const el = Object.assign(doc.createElement('div'), { id: 'payoff', className: 'sheet', innerHTML: '<i></i><i></i>' }); doc.body.appendChild(el); // .sheet: controls.js leaves its touches alone
  for (const b of el.children) b.style.height = `${C.bars * 100}%`;
  let shown = false, down = null;
  el.addEventListener('pointerdown', (e) => { e.stopPropagation(); e.preventDefault(); down = e.pointerId; });
  el.addEventListener('pointerup', (e) => { e.stopPropagation(); if (down === e.pointerId) { down = null; onSkip(); } });
  addEventListener('keydown', (e) => { if (!shown) return; e.stopImmediatePropagation(); e.preventDefault(); if (!e.repeat) onSkip(); }, { capture: true });
  return { show(on) { if (on === shown) return; shown = on; down = null; el.style.display = on ? 'block' : 'none'; doc.body.classList.toggle('payoff', on); } };
}

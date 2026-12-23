// The payoff shot (J, 2026-12-23): when an accident springs and takes somebody, cut to him for a few slow seconds, then back to the view you had.
// One system, driven by PAYOFF.shots: a new accident needs an entry there (and, if anything moves, one in falls.js).
// The player is safe while it plays: the sim is not ticked, sent nothing and logs nothing, so nobody can spot, chase, aim or shoot, and sim.rewind()
// still gives the same run. The director here is pure (tests drive it).
import { bodyPoint as pointOf, createLetterbox, cutAt as cutIn, cutsOf as cutsIn, shotAge as ageIn, shotCamera as cameraIn, shotLength as lengthOf } from '../../vendor/3d_engine/cutscene.js';
import DAY from '../../data/day.json' with { type: 'json' };

export const PAYOFF = {
  seconds: 3,            // how long a shot lasts
  slow: 0.6,             // animation seconds per real second inside it (falls.js ages, and everyone's motion)
  pinAheadMin: 1.5,      // game minutes before a loosened thing's event that its room is asked for and kept (streaming.js)
  storageKey: 'undercover.payoff', on: true, // the pause sheet's switch, saved on this device
  bars: 0.075,           // the letterbox: each bar, share of the screen's height
  // per accident. anchor: what camera and look are measured from, as [right, up, out]:
  //   'door'  the building's street door (out: into the street)    'room' a drawn room's own frame    'line' half way from a town object to the victims (out: toward them)
  // room: the sim room the view is in (null: outdoors). stream: what must be built to show it.
  // A shot is one view ({ camera, look, fov }) or a list of cuts, each { seconds, camera, look, fov, to: { camera, look, fov }, slow } eased from start to
  // `to`. follow: 'victim' (or a person's id): `look` is measured from that body as it is drawn, so a fall is tracked. ride: the same for `camera`.
  // fit (one view only): m of margin, pulls the camera sideways until the whole line is on screen.
  shots: {
    balcony_rail: { anchor: 'door', place: 'hill', room: null, cuts: [
      // close, just outside the rail and a little under him: the cigar, and the rail going
      { seconds: 1, camera: [1.2, 5.45, 4.5], look: [0.05, 6.05, 1.55], fov: 44, to: { camera: [0.95, 5.3, 4.0], look: [0, 6.1, 1.6] } },
      // low in the street: down he comes, toward you, and the door guard sees it
      { seconds: 2, camera: [0.7, 0.45, 6.7], follow: 'victim', look: [0, 0.1, 0], fov: 46, to: { follow: null, look: [0.1, 1.35, 2.6], camera: [0.8, 0.8, 8.2], fov: 56 } },
    ] },
    // glass up, the rope goes, down with it onto him. hide: furniture that would stand before his face. clear: m round the lens kept free of people.
    chandelier: { anchor: 'room', key: 'dining', room: 'dining_room', stream: ['room:dining', 'room:hall', 'baked:dining'], need: 'room:dining', hide: { room: 'dining', things: ['candelabra'] }, clear: 1.9, cuts: [
      { seconds: 1.1, camera: [0.55, 1.78, 1.25], look: [-0.2, 1.4, -1.1], fov: 54, to: { camera: [0.3, 1.64, 0.3], look: [-0.17, 1.43, -1.15], fov: 46 } },
      { seconds: 0.55, camera: [0.3, 1.64, 0.3], look: [-0.17, 1.43, -1.15], fov: 46, to: { camera: [0.55, 1.55, 0.7], look: [0, 2.55, -1.15], fov: 58 } },
      { seconds: 0.6, camera: [0.55, 1.55, 0.7], look: [0, 2.55, -1.15], fov: 58, to: { camera: [0.6, 1.9, 0.85], look: [-0.05, 1.15, -1.0], fov: 54 } },
      { seconds: 0.75, camera: [0.6, 1.9, 0.85], look: [-0.05, 1.15, -1.0], fov: 54, to: { camera: [0.45, 1.95, 0.45], look: [-0.05, 1.08, -0.9], fov: 48 } },
    ] },
    // the fuse, the salute; the bang from where they land; then the one who got away with it
    cannon: { anchor: 'line', object: 'salute_cannon', room: null, clear: 2.4, cuts: [
      { seconds: 0.8, slow: 0.55, camera: [1.05, 1.9, -6.0], look: [-0.8, 1.05, 2.5], fov: 48, to: { camera: [0.95, 1.85, -5.5], fov: 42 } },
      { seconds: 1.45, camera: [0.35, 0.75, 8.2], look: [0, 1.3, 2.4], fov: 64, to: { camera: [0.25, 0.9, 7.8], look: [0, 0.85, 3.4] } },
      { seconds: 0.75, slow: 0.55, ride: 'bodyguard_1', camera: [0.5, 0.95, -2.1], follow: 'bodyguard_1', look: [0, 0.6, 0], fov: 46, to: { camera: [0.3, 0.85, -1.55], fov: 38 } },
    ] },
  },
  body: { middle: 0.9, lying: 0.3 }, // m up a drawn body that a following view looks at: standing or in the air, and down
};

// The camera, the cuts and the letterbox are 3D_engine's (cutscene.js); here they are asked for by the accident's id.
const shot = (id, C) => C.shots[id];
export const cutsOf = (id, C = PAYOFF) => cutsIn(shot(id, C), C), shotLength = (id, C = PAYOFF) => lengthOf(shot(id, C), C), cutAt = (id, t, C = PAYOFF) => cutIn(shot(id, C), t, C), shotAge = (id, t, C = PAYOFF) => ageIn(shot(id, C), t, C);
export const bodyPoint = (p, C = PAYOFF) => pointOf(p, C), shotCamera = (id, anchor, aspect = 0.5, C = PAYOFF, t = 0, find = null) => cameraIn(shot(id, C), anchor, aspect, C, t, find);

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
      if (shot) { shot.t += realDt; if (shot.t < shotLength(shot.id, C)) return held(); end(); return held(); }
      const s = sim.tick(dt), fresh = (s.sprung ?? []).filter((id) => !seen.has(id));
      seen.clear(); for (const id of s.sprung ?? []) seen.add(id); // a rewind takes it back out, and it can play again
      const id = fresh.find((k) => C.shots[k] && s.felled?.[k]?.length); // somebody has to be under it: a miss gets none
      if (id && !s.over && enabled() && ready(id)) { shot = { id, t: 0, felled: s.felled[id] }; keep(id, true); }
      ahead(s);
      return s;
    },
  };
}

/** The letterbox, and the tap (or key) that skips; the HUD is away meanwhile. */
export function createPayoffScreen(onSkip, C = PAYOFF, doc = document) {
  const style = doc.createElement('style'); style.textContent = 'body.cutscene #hud > :not(.sheet){visibility:hidden}'; doc.head.appendChild(style);
  return createLetterbox(onSkip, { ...C, className: 'sheet' }, doc); // .sheet: controls.js leaves its touches alone
}

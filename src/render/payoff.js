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

/** A shot's cuts: a one-view entry is one cut as long as C.seconds. */
export function cutsOf(id, C = PAYOFF) { const q = C.shots[id]; return q.cuts ?? [{ ...q, seconds: C.seconds }]; }
export const shotLength = (id, C = PAYOFF) => cutsOf(id, C).reduce((s, c) => s + c.seconds, 0);
/** Which cut is on at t seconds into the shot, and how far through it (0..1). */
export function cutAt(id, t, C = PAYOFF) { const cuts = cutsOf(id, C); let from = 0; for (let i = 0; ; i++) { const c = cuts[i]; if (i === cuts.length - 1 || t < from + c.seconds) return { cut: c, i, u: Math.max(0, Math.min(1, (t - from) / c.seconds)) }; from += c.seconds; } }
/** The animation's age at t seconds into the shot (each cut may run at its own speed). */
export function shotAge(id, t, C = PAYOFF) { let from = 0, age = 0; for (const c of cutsOf(id, C)) { age += Math.max(0, Math.min(c.seconds, t - from)) * (c.slow ?? C.slow); from += c.seconds; } return age; }
/** The point of a drawn body a view follows. */
export function bodyPoint(p, C = PAYOFF) {
  const up = p.standing === false && !p.air ? C.body.lying : C.body.middle, pitch = p.pitch ?? 0, h = p.heading ?? 0;
  return { x: p.x + Math.sin(h) * Math.sin(pitch) * up, y: (p.y ?? 0) + Math.cos(pitch) * up, z: p.z + Math.cos(h) * Math.sin(pitch) * up };
}

/** A spot in an anchor's frame ([right, up, out] from { x, y, z, heading }) in the world: [x, y, z]. */
export function inFrame(a, [right, up, out]) { const s = Math.sin(a.heading), c = Math.cos(a.heading); return [a.x + c * right + s * out, a.y + up, a.z - s * right + c * out]; }

/**
 * The camera for a shot at t seconds: { pos, at, fov, cut }. anchor: { x, y, z, heading, span? }; aspect: the screen's width / height;
 * find(who): the point of a followed body now ({ x, y, z }) or null, then that view is measured from the anchor.
 */
export function shotCamera(id, anchor, aspect = 0.5, C = PAYOFF, t = 0, find = null) {
  const { cut, i, u } = cutAt(id, t, C), k = u * u * (3 - 2 * u);
  const view = (v) => {
    let [right, up, out] = v.camera;
    if (v.fit != null && anchor.span) right = Math.sign(right || 1) * Math.max(Math.abs(right), (anchor.span / 2 + v.fit) / (Math.tan((v.fov * Math.PI) / 360) * aspect));
    const from = (who, offset) => { const b = who ? find?.(who) : null; return inFrame(b ? { ...anchor, x: b.x, y: b.y, z: b.z } : anchor, offset); };
    return { pos: from(v.ride, [right, up, out]), at: from(v.follow, v.look), fov: v.fov };
  };
  const a = view(cut), b = cut.to ? view({ ...cut, ...cut.to }) : a, mix = (p, q) => p.map((n, j) => n + (q[j] - n) * k);
  return { pos: mix(a.pos, b.pos), at: mix(a.at, b.at), fov: a.fov + (b.fov - a.fov) * k, cut: i };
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

const CSS = `
#payoff{position:fixed;inset:0;z-index:4;display:none;touch-action:none;-webkit-user-select:none;user-select:none}
#payoff i{position:absolute;left:0;right:0;background:#000}
#payoff i:first-of-type{top:0}#payoff i:last-of-type{bottom:0}
#payoff b{position:absolute;inset:0;opacity:0;pointer-events:none}
body.payoff #hud > :not(.sheet){visibility:hidden}
`;

/** The letterbox, and the tap (or key) that skips. The touch ends here: it fires nothing and moves nobody. -> { show(on) } */
export function createPayoffScreen(onSkip, C = PAYOFF, doc = document) {
  const style = doc.createElement('style'); style.textContent = CSS; doc.head.appendChild(style);
  const el = Object.assign(doc.createElement('div'), { id: 'payoff', className: 'sheet', innerHTML: '<i></i><i></i><b></b>' }); doc.body.appendChild(el); // .sheet: controls.js leaves its touches alone
  for (const b of el.querySelectorAll('i')) b.style.height = `${C.bars * 100}%`;
  let shown = false, down = null;
  el.addEventListener('pointerdown', (e) => { e.stopPropagation(); e.preventDefault(); down = e.pointerId; });
  el.addEventListener('pointerup', (e) => { e.stopPropagation(); if (down === e.pointerId) { down = null; onSkip(); } });
  addEventListener('keydown', (e) => { if (!shown) return; e.stopImmediatePropagation(); e.preventDefault(); if (!e.repeat) onSkip(); }, { capture: true });
  const glare = el.querySelector('b');
  return { flash(opacity, color) { glare.style.opacity = String(opacity); if (color) glare.style.background = color; }, show(on) { if (on === shown) return; shown = on; down = null; el.style.display = on ? 'block' : 'none'; doc.body.classList.toggle('payoff', on); } };
}

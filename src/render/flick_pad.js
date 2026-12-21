// The flick pad, ported from football_game (src/game/flick_pad.ts, two_thumbs.ts, control_places.ts; moves to 3D_engine
// next): the steering stick bottom right, a glass plus bottom left that is a legend for the four flicks the left thumb
// makes anywhere off the stick. No words on it: the arm that fires lights up and its word shows briefly over the pad.
// Arms dim when they have nothing to do. Pure: no DOM (the drawing is in controls.js). Px are CSS px, y down.
//   ▲ tackle            ▼ engage: pick up / use an item (pour), drag a body; ▼ again releases it (drop, or hide at a stash)
//   ◀ take outfit       ▶ use: door in/out, free prisoner, exfil
export const PAD = {
  innerR: 32, outerR: 54, barHalfW: 17, cornerPx: 9, chevronPx: 6, litScale: 1.7, litGlowPx: 18, litMs: 450, wordMs: 900,
  streakPx: 22, streakWidthPx: 7, dimAlpha: 0.35, grainAlpha: 0.06, font: '600 12px -apple-system, system-ui, sans-serif',
  armFont: '700 9px -apple-system, system-ui, sans-serif', armWordAt: 42, armLinePx: 10, // the word inside each arm, past its chevron
  colors: {
    glassTop: 'rgba(255,255,255,0.2)', glassBottom: 'rgba(255,255,255,0.05)', rim: 'rgba(255,255,255,0.55)', edgeShade: 'rgba(0,0,0,0.12)',
    glare: 'rgba(255,255,255,0.38)', short: 'rgba(255,255,255,0.9)', lit: '#ffffff', glow: 'rgba(245,198,68,0.9)', streak: '#f5c644',
    text: 'rgba(255,255,255,0.95)', shadow: 'rgba(0,0,0,0.55)',
  },
  // a flick: out at least flickMinPx within flickMaxMs, mostly along one axis (football's gestures)
  gesture: { flickMinPx: 36, flickMaxMs: 320, axisRatio: 1.6 },
  // the target: the nearest valid person within frontDeg of where the hero faces
  frontDeg: 75,
  carriedCost: 100, // m: the body you are carrying is offered only when no other body is near
};

export const STICK = {
  radiusPx: 56, knobR: 18, dead: 0.12, curve: 1.4,
  knob: { top: 'rgba(255,255,255,0.5)', bottom: 'rgba(255,255,255,0.22)', rim: 'rgba(255,255,255,0.75)' },
  knobHeld: { top: 'rgba(255,255,255,0.72)', bottom: 'rgba(255,255,255,0.38)', rim: 'rgba(255,255,255,0.9)' },
};

export const LAYOUT = {
  portrait: { stickFromSidePx: 82, stickFromBottomPx: 104, padFromSidePx: 80, padFromBottomPx: 104 },
  landscape: { stickFromSidePx: 112, stickFromBottomPx: 96, padFromSidePx: 104, padFromBottomPx: 96 },
};

/** The four arms: the word shown when it fires, the sim action types it can do (first match wins), where its chevron sits. */
export const PAD_ARMS = [
  { arm: 'up', label: 'Tackle', types: ['knockout', 'eliminate'], from: [0, -12], to: [0, -24] },
  // J (2026-12-20): down engages: an item (pick up a bottle, pour) or a body (drag); down again releases what you drag
  { arm: 'down', label: 'Engage', types: ['hide_body', 'drop', 'use_item', 'pick_up', 'drag'], from: [0, 12], to: [0, 24] },
  { arm: 'left', label: 'Take outfit', types: ['dress_comrade', 'take_outfit'], from: [-12, 0], to: [-24, 0] },
  { arm: 'right', label: 'Use', types: ['free', 'exfil', 'enter', 'exit'], from: [12, 0], to: [24, 0] },
];

/** The word that flashes over the pad when an entry fires (the arm's own word if none). */
export const FIRE_WORDS = { knockout: 'Tackle', eliminate: 'Tackle', drag: 'Drag', drop: 'Drop', hide_body: 'Hide', pick_up: 'Pick up', use_item: 'Use', take_outfit: 'Take outfit', dress_comrade: 'Dress comrade', free: 'Free', exfil: 'Escape', enter: 'Go in', exit: 'Go out' };
/** Each arm's word for the entry armTargets picked ({ up: 'Tackle', ... }); arms with nothing to do are left out. */
export function armWords(targets) { return Object.fromEntries(PAD_ARMS.filter((a) => targets?.[a.arm]).map((a) => [a.arm, fireWord(targets[a.arm], a.arm)])); }
export function fireWord(entry, arm) { return FIRE_WORDS[entry?.type] ?? PAD_ARMS.find((a) => a.arm === arm)?.label ?? ''; }

/** Stick bottom right, pad bottom left, either way up. */
export function controlSpots(w, h, C = LAYOUT) {
  const l = w > h ? C.landscape : C.portrait;
  return { stick: { x: w - l.stickFromSidePx, y: h - l.stickFromBottomPx }, pad: { x: l.padFromSidePx, y: h - l.padFromBottomPx } };
}

/** A touch's samples [{x, y, at}] as a flick: 'up' | 'down' | 'left' | 'right', or null (a tap, a slow drag, a diagonal). */
export function classifyFlick(samples, G = PAD.gesture) {
  if (samples.length < 2) return null;
  const a = samples[0], b = samples[samples.length - 1];
  if (b.at - a.at > G.flickMaxMs) return null;
  const dx = b.x - a.x, dy = b.y - a.y, ax = Math.abs(dx), ay = Math.abs(dy);
  if (Math.hypot(dx, dy) < G.flickMinPx) return null;
  if (ax >= ay * G.axisRatio) return dx > 0 ? 'right' : 'left';
  if (ay >= ax * G.axisRatio) return dy > 0 ? 'down' : 'up';
  return null;
}

/** Is a point at (x, z) within frontDeg of where someone at p (x, z, heading; 0 = +z) faces? */
export function inFront(p, x, z, deg = PAD.frontDeg) {
  const dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz);
  if (d < 1e-6) return true;
  return (dx * Math.sin(p.heading) + dz * Math.cos(p.heading)) / d >= Math.cos((deg * Math.PI) / 180);
}

/**
 * What each arm would do now: { up, down, left, right } -> a nearby() entry or null. People-targeted entries take the
 * nearest valid person in front of the hero; entries without a person (doors, drop, exfil) take the first offered.
 * people: the sim's people (their spots). In a room people are drawn at seats, so `where` (id -> {x, z, heading}) may give
 * their drawn place for the facing test; a body on the ground always uses the sim's spots and skips the facing test.
 */
export function armTargets(nearby, player, people, where = null, C = PAD) {
  const byId = new Map(people.map((p) => [p.id, p]));
  const out = {};
  for (const a of PAD_ARMS) {
    out[a.arm] = null;
    for (const type of a.types) {
      const list = nearby.filter((n) => n.type === type && !n.disabled);
      if (!list.length) continue;
      const withTarget = list.filter((n) => n.targetId), plain = list.filter((n) => !n.targetId);
      if (plain.length) { out[a.arm] = plain[0]; break; }
      const me = where?.get?.('player') ?? player, pl = { x: me.x, z: me.z, heading: me.heading ?? player.heading };
      // a body on the ground: the sim's spots and no facing test (the drawn body lies where its fall clip left it, and in a
      // room the hero is drawn at a fixed spot, so "in front" would drop it); the nearest body wins
      const cands = withTarget.map((n) => {
        const sp = byId.get(n.targetId), down = isDown(sp);
        return down ? { n, at: sp, from: player, down } : { n, at: where?.get?.(n.targetId) ?? sp, from: pl, down };
      }).filter((c) => c.at && (c.down || inFront(pl, c.at.x, c.at.z, C.frontDeg)))
        .map((c) => ({ ...c, cost: (c.down ? Math.hypot(c.at.x - c.from.x, c.at.z - c.from.z) : aimCost(pl, c.at)) + (c.n.targetId === player.carrying ? C.carriedCost : 0) })) // the body you carry comes last
        .sort((u, v) => u.cost - v.cost);
      if (cands.length) { out[a.arm] = cands[0].n; break; }
    }
  }
  return out;
}

/** Is this sim person down (knocked out or dead)? */
export function isDown(p) { return !!p && (p.alive === false || p.conscious === false); }

/** Distance, stretched for people off to the side, so the one straight ahead wins over a slightly nearer one beside you. */
export function aimCost(p, at) {
  const dx = at.x - p.x, dz = at.z - p.z, d = Math.hypot(dx, dz);
  const cos = d < 1e-6 ? 1 : (dx * Math.sin(p.heading) + dz * Math.cos(p.heading)) / d;
  return d * (2 - cos);
}

/** The arm lit now and how far through its light (t 0..1), or null. */
export function padLitAt(last, now, C = PAD) {
  if (!last || now - last.at < 0 || now - last.at >= C.litMs) return null;
  return { arm: last.arm, t: (now - last.at) / C.litMs };
}

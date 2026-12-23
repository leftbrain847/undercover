// How each accident is seen: pure functions of the animation's age (seconds since it sprang), so the same fall plays live, inside the payoff shot
// (payoff.js drives the age from its own clock) or not at all (age Infinity: everything already where the sim says). No three.js here; falls_fx.js
// moves the meshes. The sim has already decided who is dead and where he ends up: nothing here changes it.
export const FALLS = {
  balcony_rail: {
    crack: 0.2, tip: 0.35, drop: 0.65, land: 1.3, end: 1.7, // s: the rail gives, he starts over it, he leaves the slab, he hits the street, he has stopped bouncing
    start: 1.35, edge: 1.8,     // m out from the door: where his feet are as he leans, and where they leave the slab
    lean: 0.12, over: 1.1,      // pitch (rad) as he leans, and as his feet leave
    body: 0.9, lying: 0.18,     // m: feet to middle of a standing man; how high his middle lies
    wobble: 0.45, bounce: 0.22, // roll (rad) as he flails; m he bounces
    cigar: { side: 0.7, height: 1.5 }, // where it ends beside him, and how high above his feet it starts
    piece: { side: 2.9, out: 0.9, rest: 0.08 }, // the length of railing: how far along and out it lands (clear of him), and how high it lies
    sounds: [{ at: 0.2, kind: 'crack' }, { at: 1.3, kind: 'thud', shake: 0.14 }],
    heard: 1.3,                 // s: when people round about flinch
    splinters: { count: 9, color: '#f1e3c6', over: 0.8 }, // from both ends of the length of railing as it gives
    dust: { count: 14, colors: ['#e8d8b8', '#bfae8e'], life: 0.8, spread: [0.6, 0.2], rise: 0.15, size: [0.08, 0.3], alpha: 0.5 },
    ember: { count: 2, colors: ['#ff5a00', '#b83000'], life: 1, spread: [0.008, 0.008], rise: 0, size: [0.065, 0.065], alpha: 1, add: true, flicker: 1.3 },
  },
  chandelier: {
    crack: 0.85, land: 1.35,    // s: the rope snaps as his glass is up; it lands on him (until then he is alive, toasting)
    room: 'dining',             // the drawn room it hangs in
    raised: 'toast_high',       // the toast as drawn: the glass held high (acting.js)
    glass: { up: 0.07, size: 1.5, drop: 0.3, table: 0.84 }, // the goblet in that hand: above the wrist (m), drawn large enough to read; when the thing lands it falls (s) to the table (m) and lies there
    brass: { color: '#b08d4a', metal: 0.55, rough: 0.34 }, flame: { color: '#ffdca0', power: 2.2 }, // as the hall's chandelier (house_view.js), candles lit
    hang: { x: 0, z: -1.15 },   // over the head of the table, in the room's frame
    rest: { y: 0.98, z: 0.2, tilt: 0.37 },   // where its ring ends up (m over the floor, m towards the table) and how it sits (rad)
    glow: { color: '#7a5a24', power: 0.55 },
    loose: 0.07,                // rad: how it hangs once its rope has been loosened
    shakeWithin: 15,            // m: how near the camera's player must be to feel it land
    rattle: { seconds: 1.3, hop: 0.045, rate: 26, things: ['dining_table', 'place_setting', 'candelabra', 'decanter_set'] },
    sounds: [{ at: 0.85, kind: 'crack' }, { at: 1.35, kind: 'crash', shake: 0.11 }],
    heard: 1.35,
    dust: { count: 12, colors: ['#f4ead2', '#ffd9a0'], life: 0.55, spread: [0.85, 0.2], rise: 0.1, size: [0.05, 0.18], alpha: 0.45 },
    snap: { count: 7, colors: ['#efe4c8', '#cbb894'], life: 0.55, spread: [0.3, 0.2], rise: -0.2, size: [0.07, 0.22], alpha: 0.85 }, // plaster from the ceiling rose
  },
  cannon: {
    boom: 0.5, land: 1.2, end: 1.5, // s: it goes off, they come down on their backs, they have stopped bouncing
    apart: 0.7,               // m between two who stood on the same spot
    height: 1.35, body: 0.9, lying: 0.16, bounce: 0.2, // m: how high they are thrown, feet to middle, how high the middle lies
    object: 'salute_cannon', soot: { ids: ['bodyguard_1'], within: 9 }, // unhurt, but nearest: he wears it
    flash: { fade: 0.22, color: '#fff3cf' }, // the whole screen, in the shot
    fire: { count: 20, colors: ['#ffb12e', '#ff6a12', '#ffe9a8'], life: 0.3, spread: [0.9, 1.1], rise: 0.6, size: [0.5, 1.5], alpha: 0.95, add: true, speed: 14 },
    smoke: { count: 46, colors: ['#2b2521', '#403830', '#1c1815'], life: 2.4, spread: [1.35, 1.5], rise: 0.55, size: [0.45, 1.35], alpha: 0.95, speed: 5, stagger: 0.18, until: 0.74 }, // gone before the view turns to the one left standing
    gun: { count: 16, colors: ['#4a423a', '#2e2823'], life: 2.2, spread: [0.6, 0.7], rise: 0.5, size: [0.3, 0.95], alpha: 0.9, speed: 4 },
    fuse: { count: 12, colors: ['#ffcf5a', '#ff7a1a', '#fff2c0'], life: 0.28, spread: [0.2, 0.2], rise: 0.3, size: [0.05, 0.09], alpha: 1, add: true, gravity: 2.2, flicker: 3, speed: 16 },
    blast: { toGun: 0.9, up: 1.0 }, // where it bursts: m from between the victims towards the gun, and up
    breech: { up: 1.3, back: 0.65 },  // where the fuse sizzles, from the gun's middle
    litter: [{ kind: 'cap', who: 'general', look: { crown: '#f2efe6', band: '#8d1f24' } }, { kind: 'cap', who: 'colonel', look: { crown: '#27304a', band: '#8d1f24' } }, { kind: 'boot', who: 'general', look: {} }],
    fly: { over: 0.95, on: 1.5, rise: 1.5, spin: 2.2 }, // s in the air, m past where the man lands, m above the straight line, turns
    salute: 'salute_hold', blink: [1.5, 1.72], turn: 1.3, // the unhurt one: the ages of his one slow blink, and when he has turned to face you
    cough: { at: [1.34, 1.43], lasts: 0.08, bend: 0.11 }, // two small coughs before it: when, how long each (s), how far he doubles (rad)
    wisp: { count: 7, colors: ['#8d8880', '#a9a39a'], life: 1.3, spread: [0.015, 0.02], rise: 0.22, size: [0.03, 0.09], alpha: 0.6, flicker: 1 }, wispFrom: 0.5, wispUp: 0.2, // smoke off his cap: from this long after the bang, this far over his head (m)
    sounds: [{ at: 0.5, kind: 'thud', shake: 0.2 }, { at: 1.2, kind: 'thud', shake: 0.1 }],
    heard: 0.5,
  },
};
/** People round about, when something comes down: who, how long, and what they do. Drawing only: nobody is alarmed. */
export const REACT = { radius: 10, level: 2.5, seconds: 4, flinch: 0.55, moves: ['hands_up', 'look_round'], still: ['idle', 'work', 'serve', 'smoke'], calm: 0.12 };

const clamp = (v) => Math.max(0, Math.min(1, v)), lerp = (a, b, u) => a + (b - a) * u, over = (age, a, b) => clamp((age - a) / (b - a));
export const outward = (h) => ({ x: Math.sin(h), z: Math.cos(h) });

/**
 * The general going over his railing. balcony: the balcony spot { x, z, y, heading } (its middle), half: m from the door to it; to: where the sim
 * has him now { x, z }; ground(x, z). -> the drawn man's fields, and the cigar.
 */
export function railFall(age, { balcony, half, to, ground }, F = FALLS.balcony_rail) {
  const h = balcony.heading, o = outward(h), door = { x: balcony.x - o.x * half, z: balcony.z - o.z * half }, side = { x: o.z, z: -o.x };
  const at = (out) => ({ x: door.x + o.x * out, z: door.z + o.z * out }), g = ground(to.x, to.z);
  const cigarEnd = { x: to.x + side.x * F.cigar.side, y: g + 0.04, z: to.z + side.z * F.cigar.side };
  const man = { heading: h, alive: true, conscious: true, air: true, face: 1 };
  if (age >= F.end) return { man: null, cigar: cigarEnd };
  if (age >= F.land) { const u = over(age, F.land, F.end); return { man: { ...man, x: to.x, z: to.z, y: g + F.bounce * Math.sin(Math.PI * u) * (1 - u), pitch: 0, roll: 0, play: 'lie_front', settle: true, alive: false, conscious: false, air: false }, cigar: cigarEnd }; }
  if (age < F.tip) { const u = over(age, 0, F.tip), p = at(F.start); return { man: { ...man, x: p.x, z: p.z, y: balcony.y, pitch: F.lean * u, roll: 0, act: 'lean_rail', face: age < F.crack ? 0 : 1 }, cigar: { x: p.x + o.x * 0.3 + side.x * 0.15, y: balcony.y + F.cigar.height, z: p.z + o.z * 0.3 + side.z * 0.15 } }; }
  if (age < F.drop) { const u = over(age, F.tip, F.drop), p = at(lerp(F.start, F.edge, u)), pitch = lerp(F.lean, F.over, u * u); return { man: { ...man, x: p.x, z: p.z, y: balcony.y, pitch, roll: 0, play: 'hands_up' }, cigar: { x: p.x + o.x * 0.4, y: balcony.y + F.cigar.height + 0.2 * u, z: p.z + o.z * 0.4 } }; }
  // in the air: his middle goes down an arc, the body turning flat about it
  const u = over(age, F.drop, F.land), p0 = at(F.edge), c0 = { x: p0.x + o.x * Math.sin(F.over) * F.body, y: balcony.y + Math.cos(F.over) * F.body, z: p0.z + o.z * Math.sin(F.over) * F.body };
  const c1 = { x: to.x + o.x * F.body, y: g + F.lying, z: to.z + o.z * F.body }, c = { x: lerp(c0.x, c1.x, u), y: lerp(c0.y, c1.y, u * u), z: lerp(c0.z, c1.z, u) };
  const pitch = lerp(F.over, Math.PI / 2, u), roll = F.wobble * Math.sin(u * Math.PI * 3) * (1 - u), back = Math.sin(pitch) * F.body;
  const cp = { x: p0.x + o.x * 0.4, y: balcony.y + F.cigar.height + 0.2, z: p0.z + o.z * 0.4 };
  return { man: { ...man, x: c.x - o.x * back, z: c.z - o.z * back, y: c.y - Math.cos(pitch) * F.body, pitch, roll, play: 'hands_up' }, cigar: { x: lerp(cp.x, cigarEnd.x, u), y: lerp(cp.y, cigarEnd.y, u * u), z: lerp(cp.z, cigarEnd.z, u) } };
}

/** A man thrown by the cannon. from: where he stood { x, z, heading }; to: where the sim has him { x, z, heading }. */
export function blastFall(age, { from, to, ground }, F = FALLS.cannon) {
  const man = { alive: true, conscious: true, face: 1 };
  if (age < F.boom) return { ...man, x: from.x, z: from.z, y: ground(from.x, from.z), heading: from.heading, pitch: 0, roll: 0, act: F.salute, settle: true };
  if (age >= F.land) { const u = over(age, F.land, F.end), g = ground(to.x, to.z); return { ...man, x: to.x, z: to.z, y: g + F.bounce * Math.sin(Math.PI * u) * (1 - u), heading: to.heading, pitch: 0, roll: 0, play: 'lie_back', settle: true, alive: false, conscious: false }; }
  const u = over(age, F.boom, F.land), o = outward(to.heading), pitch = -(Math.PI / 2) * Math.min(1, u * 1.15), back = Math.sin(pitch) * F.body; // over backwards, his middle on an arc
  const c = { x: lerp(from.x, to.x - o.x * F.body, u), y: lerp(ground(from.x, from.z) + F.body, ground(to.x, to.z) + F.lying, u) + F.height * Math.sin(Math.PI * u), z: lerp(from.z, to.z - o.z * F.body, u) };
  return { ...man, x: c.x - o.x * back, z: c.z - o.z * back, y: c.y - Math.cos(pitch) * F.body, heading: to.heading, pitch, roll: 0.25 * Math.sin(u * Math.PI * 2), play: 'hands_up', air: true };
}

/** The man at the table: he toasts until it lands on him, then he is face down in his dinner. */
export function toastHit(age, F = FALLS.chandelier) {
  const hit = age >= F.land;
  return { anim: 'sit', act: hit ? 'slump' : 'toast', standing: true, alive: !hit, conscious: !hit, face: age >= F.crack ? 1 : 0, settle: !hit || age > F.land + 1 }; // the glass is up from the first frame
}

/** Where the chandelier is: { y, z, tilt }: its ring m over the room's floor, m from where it hung towards the table, and rad. hung: its ring's height as it hangs. */
export function chandelierAt(age, hung, F = FALLS.chandelier) {
  const u = over(age, F.crack, F.land), k = u * u, after = age > F.land ? Math.max(0, 1 - (age - F.land) / 0.5) : 0;
  const bounce = after > 0 ? 0.09 * after * Math.abs(Math.sin((age - F.land) * 14)) : 0; // a finished fall has age Infinity: no sine of that
  return { y: lerp(hung, F.rest.y, k) + bounce, z: F.rest.z * k, tilt: F.rest.tilt * k };
}

/** The length of railing: { out, side, drop, tilt }: m further out, along, and down (of the whole fall, 0..1), rad tipped outward. */
export function railPiece(age, F = FALLS.balcony_rail) {
  const t = over(age, F.crack, F.drop), u = over(age, F.tip, F.land);
  return { tilt: (Math.PI / 2) * t * t, out: F.piece.out * u, side: F.piece.side * u, drop: u * u };
}

/**
 * Keeps each sprung accident's age. update(s, dt, shot) -> the sounds due now; shot: { id, age } while the payoff plays one (its clock owns that age).
 * finish(id): the shot is over or skipped, everything goes where the sim says. since(id): the time people have had to react (finish leaves it).
 */
export function createFalls(C = FALLS) {
  const ages = new Map(), heard = new Map(), marks = new Map();
  return {
    ages, marks, age: (id) => ages.get(id) ?? null, since: (id) => heard.get(id) ?? null,
    finish(id) { if (ages.has(id)) ages.set(id, Infinity); },
    update(s, dt, shot = null) {
      const on = s.sprung ?? [], due = [];
      for (const id of [...ages.keys()]) if (!on.includes(id)) { ages.delete(id); heard.delete(id); marks.delete(id); } // rewound to before it
      for (const id of on) {
        if (!C[id]) continue; const was = ages.get(id), age = shot?.id === id ? shot.age : was == null ? 0 : was + dt; ages.set(id, age);
        heard.set(id, shot?.id === id ? shot.age : heard.has(id) ? heard.get(id) + dt : 0);
        for (const e of C[id].sounds ?? []) if ((was == null || was < e.at) && age >= e.at && age - (was ?? 0) < 0.6) due.push({ ...e, id });
      }
      return due;
    },
  };
}

/** Is he still lying where the sim put him (not dragged off or hidden)? */
const lies = (p, s) => !p.hidden && s.player.carrying !== p.id;
const still = { suspicion: 0, speed: 0, snap: true };

/**
 * The drawn people with the accidents' poses laid over them. anchors: { balcony, half, ground, cannon }. Returns { people, cigar, smoke, heardAt }.
 * smoke: where the cannon's smoke hangs, while it does; heardAt: id -> where each accident was, for sounds and heads turning.
 */
export function poseFalls(drawn, s, falls, anchors, C = FALLS) {
  let people = drawn, cigar = null, smoke = []; const heardAt = new Map();
  const put = (id, fields) => { if (people === drawn) people = [...drawn]; const i = people.findIndex((p) => p.id === id); if (i >= 0) people[i] = { ...people[i], ...fields }; };
  const at = (id) => people.find((p) => p.id === id);
  for (const [id, age] of falls.ages) {
    const felled = s.felled?.[id] ?? [];
    if (id === 'balcony_rail' && anchors.balcony) for (const v of felled) {
      const sim = s.people.find((p) => p.id === v.id); if (!sim) continue;
      const q = railFall(age, { ...anchors, to: sim }); if (sim.hidden) continue; cigar = q.cigar; heardAt.set(id, sim);
      if (!lies(sim, s)) continue;
      put(v.id, q.man ? { ...q.man, standing: !!q.man.alive, anim: q.man.alive ? 'idle' : 'down', ...still, cue: `${id}:${q.man.play ?? q.man.act}`, fall: q.man.alive ? null : 'hit_fall_forward' } : { fall: 'hit_fall_forward' });
    }
    if (id === 'chandelier') for (const v of felled) {
      const sim = s.people.find((p) => p.id === v.id), man = at(v.id); if (!sim || !man || !lies(sim, s)) continue;
      const q = toastHit(age), act = q.act === 'toast' ? C.chandelier.raised : q.act; heardAt.set(id, man); put(v.id, { ...q, act, ...still, fall: null, cue: `${id}:${act}` });
    }
    if (id === 'cannon') {
      const F = C.cannon, gun = anchors.cannon; if (gun) heardAt.set(id, gun);
      for (const [k, v] of felled.entries()) {
        const sim = s.people.find((p) => p.id === v.id); if (!sim || !lies(sim, s)) continue;
        const side = (k - (felled.length - 1) / 2) * F.apart, across = outward(sim.heading + Math.PI / 2), from = { ...v.from, x: v.from.x + across.x * side, z: v.from.z + across.z * side }; if (gun) from.heading = Math.atan2(gun.x - from.x, gun.z - from.z); // who stood on one spot is drawn side by side
        const q = blastFall(age, { from, to: sim, ground: anchors.ground });
        put(v.id, { ...q, standing: !!q.alive, anim: q.alive ? 'idle' : 'down', ...still, cue: `${id}:${q.play ?? q.act}`, fall: q.alive ? null : 'hit_fall_back', soot: age >= F.boom });
      }
      if (age < F.boom || !gun) continue;
      if (!falls.marks.has(id)) { const near = drawn.filter((p) => F.soot.ids.includes(p.id) && p.alive && Math.hypot(p.x - gun.x, p.z - gun.z) <= F.soot.within); if (near.length) falls.marks.set(id, near.map((p) => p.id)); } // who was close enough, once
      const black = falls.marks.get(id) ?? [];
      const [b0, b1] = F.blink, lids = age > b0 && age < b1 ? Math.min(1, 2 * Math.sin(Math.PI * (age - b0) / (b1 - b0))) : 0;
      const cough = F.cough.at.reduce((v, a) => (age > a && age < a + F.cough.lasts ? F.cough.bend * Math.sin(Math.PI * (age - a) / F.cough.lasts) : v), 0);
      if (age < F.boom + F.smoke.life) { const P = blastPlaces(s, gun, anchors.ground, F); smoke = [{ x: gun.x, y: anchors.ground(gun.x, gun.z) + 1.1, z: gun.z }, ...(P ? [P.blast] : [])]; } // the gun's own, then where it burst
      for (const k of black) { const q = at(k); put(k, { soot: true, blink: lids, crooked: true, pitch: cough, ...(age >= F.turn && age < F.smoke.life && q?.alive && !q.speed ? { heading: Math.atan2(gun.x - q.x, gun.z - q.z), suspicion: 0, snap: true } : {}) }); }
    }
  }
  return { people, cigar, smoke, heardAt };
}

/** Where the cannon's effects happen, worked out once from where the men stood: { blast, gun, from: {id: spot}, to: {id: spot} }. */
export function blastPlaces(s, gun, ground, F = FALLS.cannon) {
  const felled = s.felled?.cannon ?? []; if (!felled.length || !gun) return null;
  const from = Object.fromEntries(felled.map((v) => [v.id, v.from])), to = Object.fromEntries(felled.map((v) => { const p = s.people.find((q) => q.id === v.id) ?? v.from; return [v.id, { x: p.x, z: p.z }]; }));
  const m = felled.reduce((a, v) => ({ x: a.x + v.from.x / felled.length, z: a.z + v.from.z / felled.length }), { x: 0, z: 0 }), d = Math.hypot(gun.x - m.x, gun.z - m.z) || 1, x = m.x + ((gun.x - m.x) / d) * F.blast.toGun, z = m.z + ((gun.z - m.z) / d) * F.blast.toGun;
  return { blast: { x, y: ground(x, z) + F.blast.up, z }, gun: { x: gun.x, y: ground(gun.x, gun.z) + 1.1, z: gun.z }, from, to };
}

/** Heads turn: whoever is near a thing that has just come down flinches, looks that way for a few seconds, and carries on. */
export function poseReactions(people, s, falls, heardAt, C = FALLS, R = REACT) {
  let out = people;
  for (const [id, spot] of heardAt) {
    const t = (falls.since(id) ?? -1) - C[id].heard; if (!(t >= 0 && t < R.seconds)) continue;
    const down = new Set((s.felled?.[id] ?? []).map((v) => v.id));
    out = out.map((p) => {
      if (p.id === 'player' || down.has(p.id) || p.soot /* sooted: he only stands, coughs and blinks */ || p.hidden || p.seized || p.act || !p.alive || !p.conscious || (p.suspicion ?? 0) > R.calm || (p.gun && p.gun.state !== 'stow')) return p;
      if (Math.hypot(p.x - spot.x, p.z - spot.z) > R.radius || spot.y != null && Math.abs((p.y ?? 0) - spot.y) > R.level) return p;
      if (p.speed || !R.still.includes(p.anim ?? 'idle')) return { ...p, face: 1 }; // walking or sitting: only the look on his face
      const play = R.moves[t < R.flinch ? 0 : 1];
      return { ...p, face: 1, heading: Math.atan2(spot.x - p.x, spot.z - p.z), play, cue: `react:${id}:${play}` };
    });
  }
  return out;
}

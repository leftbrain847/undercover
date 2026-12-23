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
    sounds: [{ at: 0.2, kind: 'crack' }, { at: 1.3, kind: 'thud' }],
  },
};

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

/** The length of railing: { out, side, drop, tilt }: m further out, along, and down (of the whole fall, 0..1), rad tipped outward. */
export function railPiece(age, F = FALLS.balcony_rail) {
  const t = over(age, F.crack, F.drop), u = over(age, F.tip, F.land);
  return { tilt: (Math.PI / 2) * t * t, out: F.piece.out * u, side: F.piece.side * u, drop: u * u };
}

/**
 * Keeps each sprung accident's age. update(s, dt, shot) -> the sounds due now; shot: { id, age } while the payoff plays one (its clock owns that age).
 * finish(id): the shot is over or skipped, everything goes where the sim says.
 */
export function createFalls(C = FALLS) {
  const ages = new Map();
  return {
    ages, age: (id) => ages.get(id) ?? null,
    finish(id) { if (ages.has(id)) ages.set(id, Infinity); },
    update(s, dt, shot = null) {
      const on = s.sprung ?? [], due = [];
      for (const id of [...ages.keys()]) if (!on.includes(id)) ages.delete(id); // rewound to before it
      for (const id of on) {
        if (!C[id]) continue; const was = ages.get(id), age = shot?.id === id ? shot.age : was == null ? 0 : was + dt; ages.set(id, age);
        for (const e of C[id].sounds ?? []) if ((was == null || was < e.at) && age >= e.at && age - (was ?? 0) < 0.6) due.push({ ...e, id });
      }
      return due;
    },
  };
}

/** Is he still lying where the sim put him (not dragged off or hidden)? */
const lies = (p, s) => !p.hidden && s.player.carrying !== p.id;

/**
 * The drawn people with the accidents' poses laid over them. anchors: { balcony, half, ground }. Returns { people, cigar }.
 */
export function poseFalls(drawn, s, falls, anchors) {
  let people = drawn, cigar = null;
  const put = (id, fields) => { if (people === drawn) people = [...drawn]; const i = people.findIndex((p) => p.id === id); if (i >= 0) people[i] = { ...people[i], ...fields }; };
  for (const [id, age] of falls.ages) {
    if (id !== 'balcony_rail' || !anchors.balcony) continue;
    for (const v of s.felled?.[id] ?? []) {
      const sim = s.people.find((p) => p.id === v.id); if (!sim) continue;
      const q = railFall(age, { ...anchors, to: sim }); if (sim.hidden) continue; cigar = q.cigar;
      if (!lies(sim, s)) continue;
      put(v.id, q.man ? { ...q.man, standing: !q.man.alive ? false : true, anim: q.man.alive ? 'idle' : 'down', snap: true, suspicion: 0, speed: 0, cue: `${id}:${q.man.play ?? q.man.act}`, fall: q.man.alive ? null : 'hit_fall_forward' } : { fall: 'hit_fall_forward' });
    }
  }
  return { people, cigar };
}

// The freed comrade: he keeps up with you (your trail, at your pace), through doors and inside, and when you bring him near the
// exit he runs for the low stretch of wall, climbs it and drops down the other side. Settings: config.js freedPrisoner.
import { roomPath, roomOpen, seats } from '../town/room_walk.js';

/** Where he climbs: the foot of the wall straight on from the exit, facing it. { x, z, heading } */
export function climbSpot(T, entry, F) {
  const P = T.perimeter, off = P.thickness / 2 + F.climb.face;
  return { north: { x: entry.x, z: P.z0 + off, heading: Math.PI }, south: { x: entry.x, z: P.z1 - off, heading: 0 }, east: { x: P.x1 - off, z: entry.z, heading: Math.PI / 2 }, west: { x: P.x0 + off, z: entry.z, heading: -Math.PI / 2 } }[entry.side];
}

const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

/** ctx: { C, T, S, player, entry, say, together }. -> { start(p), step(p, dt) }. */
export function createComrade({ C, T, S, player, entry, say, together, house = null }) {
  // indoors: the engine's room grid, or the whole house when it is one place (house_run.js)
  const inPath = (a, b) => (house?.has(player.room) ? house.pathIn(player.room, a, b) : roomPath(player.room, a, b)), inOpen = (x, z) => (house?.has(player.room) ? house.openAny(player.room, x, z) : roomOpen(player.room, x, z));
  const F = C.freedPrisoner, foot = climbSpot(T, entry, F);
  const gait = (name) => C.gaits.find((g) => g.name === name), gaitFor = (v) => C.gaits.filter((g) => g.speed <= v + 1e-6).at(-1) ?? C.gaits[0];
  const speak = (p, line) => S.talks.push({ id: p.id, text: line, seconds: F.lineSeconds });

  /** Freed: from here he is with you. */
  function start(p, people) {
    p.override = 'freed'; p.anim = 'idle'; p.moving = null; p.trail = []; p.goIn = 0; p.task = { kind: 'comrade' };
    if (p.room) p.at = seats(p.room, people).get(p.id) ?? (player.at ? { ...player.at } : null);
    speak(p, F.lines.freed);
  }
  /** Can he walk straight from a to b? Corners a step wide are let go: your own steps cut them too. */
  const straight = (a, b, open) => { const n = Math.ceil(flat(a, b) / 0.2); let shut = 0; for (let i = 1; i < n; i++) if (!open(a.x + ((b.x - a.x) * i) / n, a.z + ((b.z - a.z) * i) / n)) shut++; return shut * 0.2 < 0.35; };
  /** Along his trail toward `goal` (same frame as `me`), stopping `gap` short of its end. */
  function keepUp(p, me, goal, gap, find, open, cap, dt) {
    const tr = p.trail, last = tr.at(-1) ?? me;
    if (flat(last, goal) > F.crumb * 5 || !straight(last, goal, open)) { tr.length = 0; const pts = find(me, goal); tr.push(...(pts ?? [{ x: goal.x, z: goal.z }])); } // you came out somewhere else, or climbed something: a fresh way to you, round it
    else if (flat(last, goal) > F.crumb) tr.push({ x: goal.x, z: goal.z });
    if (flat(me, goal) <= gap) tr.length = 0; // close enough: no need to retrace every step
    for (let i = tr.length - 1; i > 0; i--) if (flat(tr[i], me) < F.crumb * 1.2) { tr.splice(0, i); break; } // you doubled back past him
    let left = 0, q = me; for (const t of tr) { left += flat(q, t); q = t; }
    if (left <= gap + 0.02 || !tr.length) { p.moving = null; p.heading = Math.atan2(goal.x - me.x, goal.z - me.z); return; }
    const mine = gait(player.gait)?.speed ?? 0, behind = left - gap;
    let v = Math.max(mine, behind > F.hurry ? gait('jog').speed : gait('walk').speed); if (behind > F.hurry * 2) v = gait('sprint').speed;
    if (player.gait === 'crouch' && behind < F.hurry) v = gait('crouch').speed; // you creep, he creeps
    v = Math.min(v, cap); p.moving = gaitFor(v).name;
    let go = Math.min(v * dt, behind);
    while (go > 1e-9 && tr.length) { const t = tr[0], d = flat(me, t); if (d <= go) { me.x = t.x; me.z = t.z; go -= d; tr.shift(); continue; } p.heading = Math.atan2(t.x - me.x, t.z - me.z); me.x += ((t.x - me.x) / d) * go; me.z += ((t.z - me.z) / d) * go; go = 0; }
  }
  function climb(p, dt) {
    const K = F.climb, c = p.climb; c.t += dt; p.moving = null; p.heading = foot.heading;
    if (c.t >= K.seconds + K.drop) { p.climb = null; p.escaped = true; p.task = null; say('Your comrade drops over the wall. One less thing to worry about.'); }
  }
  function step(p, dt) {
    if (p.climb) { climb(p, dt); return; }
    if (player.dead) { p.moving = null; return; }
    if (!player.room && !p.room && (p.leaving || (Math.min(flat(p, entry), flat(player, entry)) <= F.leaveWithin && flat(p, player) <= F.leaveWithin * 1.5))) { // near the exit: he goes for the wall
      if (!p.leaving) { p.leaving = true; p.trail = [...(T.findPath({ x: p.x, z: p.z }, entry) ?? []), { x: foot.x, z: foot.z }]; speak(p, F.lines.wall); }
      let go = gait('sprint').speed * dt; p.moving = 'sprint';
      while (go > 1e-9 && p.trail.length) { const t = p.trail[0], d = flat(p, t); if (d <= go) { p.x = t.x; p.z = t.z; go -= d; p.trail.shift(); continue; } p.heading = Math.atan2(t.x - p.x, t.z - p.z); p.x += ((t.x - p.x) / d) * go; p.z += ((t.z - p.z) / d) * go; go = 0; }
      if (!p.trail.length) { p.moving = null; p.heading = foot.heading; p.climb = { t: 0 }; }
      return;
    }
    if (p.leaving && p.trail.length) p.leaving = false; // you went indoors before he set off: he stays with you
    if (player.room) {
      if (p.room && together(p.room, player.room)) { if (p.at && player.at) keepUp(p, p.at, player.at, F.gapInside, inPath, inOpen, C.rooms.speedCap, dt); else p.moving = null; if (house?.has(p.room)) house.settle(p); p.x = player.x; p.z = player.z; return; }
      if (!p.room && flat(p, player) > F.gap + 0.5) { keepUp(p, p, player, 0.2, T.findPath, T.walkable, Infinity, dt); return; } // to the door you went in by
      p.moving = null; if ((p.goIn += dt) < F.doorSeconds) return;
      p.goIn = 0; p.room = player.room; p.trail = []; p.at = player.at ? { ...player.at } : null; p.x = player.x; p.z = player.z; return;
    }
    if (p.room) { // you are out: he comes out of the door after you
      p.moving = null; if ((p.goIn += dt) < F.doorSeconds) return; const d = p.room === 'balcony' ? player : T.room(p.room).door;
      p.goIn = 0; p.room = null; p.at = null; p.trail = []; p.x = d.x; p.z = d.z; return;
    }
    p.goIn = 0; keepUp(p, p, player, F.gap, T.findPath, T.walkable, Infinity, dt);
  }
  return { start, step, foot };
}

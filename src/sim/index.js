// The game's rules, headless: who walks where and when, who notices what, alerts, combat, objectives and score.
// Pure (no three.js, no DOM). The renderer calls tick(dt) each frame, draws the state it returns, and sends the
// player's input through act(). Everything tunable is in ./config.js or the data files.
import { createHouseRun } from './house_run.js';
import { HOUSE } from '../town/house.js';
import { roomGeometry, roomOpen, doorInside, pastDoor, seats } from '../town/room_walk.js';
import { createComrade } from './comrade.js';
import { brokenReel } from '../../vendor/3d_engine/takedowns.js';
import DAY from '../../data/day.json' with { type: 'json' };
import OUTFITS from '../../data/outfits.json' with { type: 'json' };
import { makeTown } from '../town/world.js';
import { SIM, mergeConfig } from './config.js';
import { perimeterExit, startSpot } from './perimeter.js';
import TALK from '../../data/talk.json' with { type: 'json' };
import { challengesDone } from './challenges.js';
import { shotHit, hitChance, SHOOTER } from '../../vendor/3d_engine/shooter.js';
import { heardBy } from '../../vendor/3d_engine/noise.js';
import { searchPlan } from '../../vendor/3d_engine/alert_stages.js';

const DEG = Math.PI / 180;
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const angleDiff = (a, b) => { let d = (a - b) % (2 * Math.PI); if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI; return Math.abs(d); };
const headingTo = (from, to) => Math.atan2(to.x - from.x, to.z - from.z); // 0 = +z
function mulberry32(a) { return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

/** Build a run. opts: { seed, config (deep-merged into SIM), day, outfits, town }. */
function buildSim(opts, C) {
  const day = opts.day ?? DAY, outfits = opts.outfits ?? OUTFITS, T = opts.town ?? makeTown();
  const rand = mulberry32(opts.seed ?? 1);
  const rooms = T.data.rooms, stashes = T.data.stashes ?? {};
  for (const k of Object.keys(stashes)) if (!k.startsWith('$')) T.where(k); // every hiding place found once while loading, so play never waits on a grid scan
  const isRoom = (k) => !!rooms[k] && !k.startsWith('$');

  const S = {
    t: 0, alert: 'calm', searchLeft: 0, warned: false, combat: false, truckGone: false, over: null,
    log: [], fired: new Set(), causes: [], // causes: the run's cause chain for over.recap
    alertness: 0, // bodies found so far (capped): makes everyone quicker to notice
    flow: { count: 0, left: 0, best: 0 }, // consecutive clean actions, and seconds until it lapses
    lastSeen: null, seenFor: 0, unseenFor: 0, loudUntil: 0, noises: [], shots: [], talks: [], known: new Set(day.known ?? []), notes: [], talkOn: null, talkDone: new Set(), path: [], marks: [], stepAt: 0, sabotaged: new Set(), felled: {}, worn: new Set(), wakes: [],
    stats: { alarms: 0, bodiesFound: 0, shots: 0, accidents: 0 },
  };
  const say = (text) => S.log.push({ min: +(S.t / 60).toFixed(2), text });

  // ---------------------------------------------------------------- people, items, player
  // 'entry' is the perimeter spot (where you start and slip away); everything else is a key from data/town.json
  const entry = perimeterExit(T, C.perimeter, T.room(C.perimeter.fromJail).door, T.where(C.perimeter.fromTruck));
  const W = (loc) => (loc === 'entry' ? { x: entry.x, z: entry.z } : T.where(loc));
  const place = (loc) => (isRoom(loc) ? { ...T.room(loc).door, room: loc } : { ...W(loc), room: null });
  const people = day.people.map((d) => {
    const at = place(d.start);
    return {
      ...d, x: at.x, z: at.z, room: at.room, heading: 0, anim: 'idle', moving: null,
      alive: true, conscious: true, hidden: false, found: false, accident: false, boarded: false, freed: false, escaped: false,
      suspicion: 0, alarmed: false, challenge: null, fireIn: 0, carries: [...(d.carries ?? [])], weapon: d.armed ?? null, sidearm: d.sidearm ?? C.guns.sidearm[d.outfit] ?? null,
      beat: -1, task: null, override: null, killedBy: null,
    };
  });
  const byId = Object.fromEntries(people.map((p) => [p.id, p]));
  const items = day.items.map((d) => {
    const at = d.carriedBy ? null : d.room ? { ...T.room(d.room).door, room: d.room } : { ...T.where(d.at), room: null };
    return { ...d, x: at?.x ?? 0, z: at?.z ?? 0, room: at?.room ?? null, holder: d.carriedBy ?? null };
  });
  const itemById = Object.fromEntries(items.map((i) => [i.id, i]));
  const poisonable = (day.poisonable ?? []).map((d) => ({ ...d, poisoned: false }));
  const start = place(day.player.start);
  const spawn = day.player.start === 'entry' ? startSpot(T, entry, C.perimeter.startOnStreetM) : { x: start.x, z: start.z, heading: Math.PI }; // on a street, facing into town
  const player = { x: spawn.x, z: spawn.z, room: start.room, heading: spawn.heading, outfit: day.player.outfit, hp: day.player.hp ?? C.combat.playerHp,
    items: [], held: null, carrying: null, input: { dx: 0, dz: 0 }, dead: false, busy: null, gait: null, at: null, hiding: null, hidAt: -Infinity, drawn: true, coolIn: 0, hurtAt: -Infinity, hot: 0 };
  const from = opts.start ? (day.starts ?? []).find((q) => q.id === opts.start) : null; // another way in (unlocked by challenges)
  if (from) { const at = place(from.at); Object.assign(player, { x: at.x, z: at.z, room: at.room, outfit: from.outfit ?? player.outfit }); }
  if (player.room) player.at = player.room === 'hall' ? { ...HOUSE.inside } : player.room === 'balcony' && C.house?.on ? { x: 0, z: 0 } : doorInside(player.room);
  S.worn.add(player.outfit);

  /** Two sim rooms you can stand in together (the jail's office and its cell). */
  const together = (a, b) => a === b || (!!a && !!b && C.joined.some((g) => g.includes(a) && g.includes(b)));
  const down = (p) => !p.alive || !p.conscious;
  const active = (p) => p.alive && p.conscious && !p.boarded && !p.escaped && !p.seized; // seized: mid-takedown
  const heldItem = () => (player.held ? itemById[player.held] ?? null : null);
  const holdingGun = () => heldItem()?.kind === 'gun' && player.drawn;
  const gunHeld = () => (heldItem()?.kind === 'gun' ? heldItem() : null);
  const gunSpec = (i) => C.guns[i?.gun ?? 'rifle'];
  const loud = () => S.t < S.loudUntil;
  const houseRun = C.house?.on ? createHouseRun({ C, T, S, player, people, goStraight }) : null;
  const comradeRun = createComrade({ C, T, S, player, entry, say, together, house: houseRun });
  const mark = (kind) => S.marks.push({ min: +(S.t / 60).toFixed(2), kind, x: +player.x.toFixed(1), z: +player.z.toFixed(1) });

  // ---------------------------------------------------------------- movement
  function routeTo(p, loc, speed, anim, onArrive) {
    const H = houseRun; if (H && !p.freed && H.has(p.room)) { if (H.has(loc)) H.go(p, loc, speed, anim, onArrive); else H.leave(p, speed, () => routeTo(p, loc, speed, anim, onArrive)); return; } // through the house on foot
    if (isRoom(loc) && p.room && rooms[p.room].place === rooms[loc].place) { // next room in the same building: no walk outside
      p.room = loc; p.task = null; p.moving = null; p.anim = anim ?? 'idle'; onArrive?.(p); return;
    }
    const target = isRoom(loc) ? T.room(loc).door : W(loc);
    if (p.room) p.room = null;
    const pts = T.findPath({ x: p.x, z: p.z }, target);
    p.task = { kind: 'route', pts, i: 1, speed, anim, loc, onArrive };
  }
  function stepAlong(p, dt) {
    const k = p.task; let left = C.speed[k.speed] ?? C.speed.walk;
    if (p.injured) left = Math.min(left, C.speed.injured);
    const v = left; left *= dt;
    while (left > 0 && k.i < k.pts.length) {
      const q = k.pts[k.i], d = dist(p, q);
      if (d <= Math.max(left, 1e-6)) { p.x = q.x; p.z = q.z; left -= d; k.i++; continue; }
      p.heading = headingTo(p, q); p.x += ((q.x - p.x) / d) * left; p.z += ((q.z - p.z) / d) * left; left = 0;
    }
    p.moving = v > C.speed.walk ? 'run' : k.speed === 'march' ? 'march' : 'walk';
    if (k.i >= k.pts.length) {
      p.moving = null; p.task = null;
      if (houseRun?.has(k.loc)) { houseRun.enter(p, k.loc, k.speed, k.anim, k.onArrive); return; }
      if (isRoom(k.loc)) p.room = k.loc;
      p.anim = k.anim ?? 'idle';
      k.onArrive?.(p);
    }
  }
  function stepFollow(p, k, dt) {
    const L = byId[k.who];
    if (!L || down(L) || L.escaped) { p.moving = null; return; }
    if (houseRun && !L.boarded && houseRun.follow(p, L, k, dt)) return;
    if (L.boarded) { if (dist(p, L) < 3) { p.boarded = true; p.room = null; } else { goStraight(p, L, C.speed.run, dt); } return; }
    if (L.room && (k.waitOutside ?? []).includes(L.room)) { p.moving = null; return; } // hang back a few steps
    if (L.room) {
      if (p.room === L.room) { p.x = L.x; p.z = L.z; p.moving = null; return; }
      if (dist(p, L) < 3) { p.room = L.room; p.x = L.x; p.z = L.z; p.moving = null; p.anim = 'idle'; return; }
      goStraight(p, L, C.speed.run, dt); return;
    }
    if (p.room) p.room = null;
    const c = Math.cos(L.heading), s = Math.sin(L.heading), [ox, oz] = k.offset ?? [0, -1];
    const slot = { x: L.x + ox * c + oz * s, z: L.z - ox * s + oz * c };
    const tgt = T.walkable(slot.x, slot.z) ? slot : { x: L.x, z: L.z };
    if (dist(p, tgt) <= C.followSlack) { p.moving = null; p.heading = L.heading; return; }
    const lead = L.task?.speed === 'run' || S.combat ? C.speed.run : (C.speed[L.task?.speed] ?? C.speed.walk) * 1.25;
    goStraight(p, tgt, lead, dt);
  }
  function goStraight(p, tgt, speed, dt) {
    const d = dist(p, tgt); if (d < 1e-6) return;
    const s = Math.min(d, speed * dt), nx = p.x + ((tgt.x - p.x) / d) * s, nz = p.z + ((tgt.z - p.z) / d) * s;
    p.heading = headingTo(p, tgt);
    if (T.walkable(nx, nz)) { p.x = nx; p.z = nz; } else { p.x = tgt.x; p.z = tgt.z; } // followers never get stuck on a corner
    p.moving = speed > C.speed.walk * 1.3 ? 'run' : 'walk';
  }

  // ---------------------------------------------------------------- the schedule
  function startBeat(p, b) {
    if (b.go) {
      const here = isRoom(b.go) ? p.room === b.go : dist(p, W(b.go)) < 1;
      if (here) { p.task = null; p.anim = b.anim ?? 'idle'; return; }
      routeTo(p, b.go, b.speed ?? 'walk', b.anim);
    } else if (b.follow) p.task = { kind: 'follow', who: b.follow, offset: b.offset, waitOutside: b.waitOutside };
    else if (b.patrol) { p.task = null; p.patrol = { locs: b.patrol, k: 0, speed: b.speed ?? 'walk' }; nextPatrol(p); }
    else if (b.board) routeTo(p, 'truck', b.speed ?? 'walk', 'idle', (q) => { q.boarded = true; say(`${q.name} climbs into the truck.`); });
  }
  function nextPatrol(p) {
    const P = p.patrol, loc = P.locs[P.k % P.locs.length]; P.k++;
    routeTo(p, loc, P.speed, 'idle', (q) => { q.task = { kind: 'wait', left: 6, then: () => nextPatrol(q) }; });
  }
  function runSchedule(p) {
    if (p.override || p.freed) return;
    const sch = p.schedule ?? [], min = S.t / 60;
    let i = -1; for (let k = 0; k < sch.length; k++) if (sch[k].at <= min) i = k;
    if (houseRun?.has(p.room)) { const n = sch[i + 1]; if (n && n.at <= min + C.house.lead && (n.board || (n.go && !houseRun.has(n.go)))) i++; } // it is a walk down the stairs and out: he sets off in time
    if (i !== p.beat) { p.beat = i; if (i >= 0) { p.patrol = null; startBeat(p, sch[i]); } }
  }
  function stepPerson(p, dt) {
    if (down(p) || p.boarded || p.escaped) { p.moving = null; return; }
    if (p.hold) { p.moving = null; return; } // being dressed
    if (p.challenge) { p.moving = null; p.heading = headingTo(p, player); return; } // he stops you and waits for an answer
    runSchedule(p);
    const k = p.task;
    if (!k) { p.moving = null; return; }
    if (k.kind === 'route') stepAlong(p, dt);
    else if (k.kind === 'house') houseRun.step(p, k, dt);
    else if (k.kind === 'follow') stepFollow(p, k, dt);
    else if (k.kind === 'comrade') comradeRun.step(p, dt);
    else if (k.kind === 'wait') { p.moving = null; k.left -= dt; if (k.left <= 0) { p.task = null; k.then?.(); } }
  }

  // ---------------------------------------------------------------- seeing
  function lineClear(a, b) {
    const d = dist(a, b), n = Math.ceil(d / C.vision.losStep);
    for (let i = 1; i < n; i++) { const t = i / n; if (!T.seesThrough(a.x + (b.x - a.x) * t, a.z + (b.z - a.z) * t)) return false; }
    return true;
  }
  /** Can observer o see a thing at {x, z, room}? Returns the distance (Infinity if not). */
  function sees(o, at) {
    if (!active(o) || o.role === 'prisoner') return Infinity;
    if (at === player && player.hiding) return Infinity;
    if (o.room || at.room) return together(o.room, at.room) ? 2 : Infinity; // rooms are small: everyone in one sees everyone
    const d = dist(o, at);
    if (d > C.vision.range * (at === player && player.gait === 'crouch' ? C.crouch.noticeMult : 1)) return Infinity; // crouching shortens how far you are noticed
    if (d > 1.2 && angleDiff(headingTo(o, at), o.heading) > (C.vision.fovDeg / 2) * DEG) return Infinity;
    return lineClear(o, at) ? d : Infinity;
  }
  const witnesses = (except = []) => (C.debug.invisiblePlayer ? [] : people.filter((o) => !except.includes(o.id) && sees(o, player) < Infinity));
  const cause = (kind, text) => S.causes.push({ min: +(S.t / 60).toFixed(2), kind, text });
  const fill = (tpl, v) => tpl.replace(/\{(\w+)\}/g, (_, k) => v[k] ?? '');
  function alarm(o, why, reason = 'other') {
    o.suspicion = 1; o.challenge = null;
    if (o.alarmed) return;
    o.alarmed = true; S.stats.alarms++;
    say(`${o.name}: ${why}`);
    cause('spotted', fill(C.recap.spotted, { who: o.name, why: C.recap.reasons[reason] ?? C.recap.reasons.other }));
    cause('alarm', C.recap.alarm);
    mark('spotted'); S.lastSeen = { x: player.x, z: player.z, room: player.room };
    if (C.staged.on) { if (reason === 'gunfire') enterCombat(); else hunt(S.lastSeen); return; }
    if (o.weapon) enterCombat(); else raiseSearch();
  }
  const raiseSearch = () => { if (!S.combat) S.searchLeft = C.alert.searchSeconds; };
  // ---------------------------------------------------------------- staged alerts: hunting, searches, waking
  const isGuard = (p) => p.role === 'guard' && !!p.weapon && !p.vip;
  /** Hunting: the clock starts again and the nearest guards share the places near the trouble (3D_engine alert_stages.js). */
  function hunt(at) {
    raiseSearch(); if (S.combat || !at) return; sweep(at);
  }
  /** The nearest guards share out the places near `at` and look in each. */
  function sweep(at) {
    const spots = [...Object.entries(stashes).filter(([k, st]) => !k.startsWith('$') && !st.room).map(([key]) => ({ key, ...T.where(key) })), ...Object.keys(rooms).filter(isRoom).map((key) => ({ key: `door:${key}`, ...T.room(key).door }))];
    const plan = searchPlan({ searchers: people.filter((p) => active(p) && isGuard(p) && !p.room), last: at, spots }, { searchers: C.staged.searchers, spotsEach: 3, within: 45 });
    for (const j of plan) { const p = byId[j.id]; p.override = 'search'; p.patrol = null; p.jobs = [{ x: at.x, z: at.z }, ...j.spots.map((k) => ({ key: k, ...spots.find((q) => q.key === k) }))]; nextJob(p); }
  }
  function nextJob(p) {
    const j = p.jobs?.shift(); if (!j) { p.override = null; p.beat = -1; p.task = null; p.anim = 'idle'; return; }
    p.task = { kind: 'route', pts: T.findPath({ x: p.x, z: p.z }, j), i: 1, speed: 'run', anim: 'look', loc: null, onArrive: (q) => {
      if (player.hiding && (j.key === player.hiding || j.key === `door:${stashes[player.hiding]?.room}`) && (j.sure || (S.combat || S.t - player.hidAt < C.hide.freshSeconds) && rand() < C.hide.checkChance)) dragOut(q);
      q.anim = 'look'; q.task = { kind: 'wait', left: C.staged.lookSeconds, then: () => nextJob(q) };
    } };
  }
  function dragOut(q) { player.hiding = null; S.sawHide = null; q.suspicion = 1; alarm(q, 'Got you! Come out of there!', 'other'); q.alarmed = true; }
  /** Someone armed watched you climb in: he comes straight to it. In a room he is there already. */
  function sawYouHide(who) {
    const o = who.filter((p) => p.weapon && p.role !== 'bodyguard').sort((a, b) => dist(a, player) - dist(b, player))[0]; if (!o) return;
    if (o.room) { S.sawHide = { id: o.id, at: S.t + C.hide.pullSeconds, stash: player.hiding }; return; }
    o.override = 'search'; o.jobs = [{ key: player.hiding, sure: true, x: player.x, z: player.z }]; nextJob(o);
  }
  /** A sound: who hears it turns to look, and goes to see when it was loud enough. */
  function noise(kind, radius, at = player) {
    if (!C.noise.on) return; const r = loud() ? Math.min(radius, C.guns.coveredNoise) * 0.6 : radius, n = { kind, x: at.x, z: at.z, room: at.room ?? null, radius: r }; S.noises.push(n);
    if (n.room) return; // inside, everyone in the room sees you anyway; the walls keep the sound in
    const saw = new Set(witnesses().map((o) => o.id)); // whoever sees you reacts to that instead
    const ears = people.filter((o) => active(o) && !o.room && !o.vip && o.role !== 'prisoner' && o.role !== 'bodyguard' && o.role !== 'escort' && o.id !== player.carrying && !saw.has(o.id));
    for (const h of heardBy(n, ears, { muffled: (a, b) => !lineClear(a, b) })) {
      const o = byId[h.id]; if (o.override || o.challenge || S.combat) continue;
      if (h.loud < C.noise.notice) { o.heading = headingTo(o, n); continue; }
      o.override = 'investigate'; o.suspicion = Math.max(o.suspicion, 0.25); const spot = T.nearest(n.x, n.z);
      o.task = { kind: 'route', pts: T.findPath({ x: o.x, z: o.z }, spot), i: 1, speed: 'walk', anim: 'look', loc: null, onArrive: (q) => { q.anim = 'look'; q.task = { kind: 'wait', left: C.noise.look, then: () => { q.override = null; q.beat = -1; q.anim = 'idle'; } }; } };
    }
  }
  function stepSystems(dt) {
    player.coolIn = Math.max(0, player.coolIn - dt);
    if (S.t - (S.pathAt ?? -Infinity) >= C.path.every) { S.pathAt = S.t; S.path.push([+player.x.toFixed(1), +player.z.toFixed(1)]); }
    if (C.noise.on && (player.gait === 'sprint' || player.gait === 'jog') && S.t - S.stepAt >= C.noise.every) { S.stepAt = S.t; noise('step', C.noise[player.gait] * C.noise.stepScale); }
    // seen or not: the trail, the way to lockdown, and hearts coming back
    const seen = witnesses().filter((o) => o.alarmed || S.combat || S.searchLeft > 0), armed = seen.filter((o) => o.weapon);
    if (seen.length) { S.lastSeen = { x: player.x, z: player.z, room: player.room }; S.unseenFor = 0; } else S.unseenFor += dt;
    if (C.staged.on && !S.combat && armed.some((o) => o.alarmed)) { S.seenFor += dt; S.searchLeft = C.alert.searchSeconds; for (const o of armed) if (o.alarmed && o.role !== 'bodyguard' && !o.room) { o.override = 'search'; o.jobs = []; if (!player.room && dist(o, player) <= C.staged.standOff && sees(o, player) < Infinity) { o.task = { kind: 'wait', left: 0.3, then: () => nextJob(o) }; o.moving = null; o.anim = 'ready'; o.heading = headingTo(o, player); continue; } o.task = { kind: 'route', pts: T.findPath(o, player), i: 1, speed: 'run', anim: 'ready', loc: null, onArrive: (q) => { q.anim = 'ready'; q.task = { kind: 'wait', left: 1, then: () => nextJob(q) }; } }; } if (S.seenFor >= C.staged.toLockdown) enterCombat(); }
    else if (C.staged.on && !S.combat) S.seenFor = Math.max(0, S.seenFor - dt * 0.5);
    if (C.staged.on && !S.combat && S.searchLeft <= 0 && S.hunted) { S.hunted = false; for (const o of people) if (o.alarmed) { o.alarmed = false; o.suspicion = Math.min(o.suspicion, 0.4); } say('They give up the search. Everyone breathes out.'); }
    if (S.searchLeft > 0) S.hunted = true;
    if (C.regen.every && player.hp < (day.player.hp ?? C.combat.playerHp) && !player.dead && S.t - player.hurtAt >= C.regen.after && S.t - (player.healAt ?? 0) >= C.regen.every) { player.hp++; player.healAt = S.t; }
    for (const w of [...S.wakes]) { const b = byId[w.id], o = byId[w.by]; if (!o || !active(o) || b.hidden || !b.alive || b.conscious || player.carrying === b.id) { S.wakes.splice(S.wakes.indexOf(w), 1); if (o?.override === 'waking') { o.override = null; o.beat = -1; } continue; } if ((w.left -= dt) <= 0) { b.conscious = true; b.found = false; b.suspicion = 0; b.beat = -1; b.task = null; b.anim = 'idle'; b.weapon = null; say(`${o.name} brings ${b.name} round.`); o.override = null; o.beat = -1; S.wakes.splice(S.wakes.indexOf(w), 1); } }
    if (S.sawHide && S.t >= S.sawHide.at) { const o = byId[S.sawHide.id]; if (player.hiding === S.sawHide.stash && active(o)) dragOut(o); S.sawHide = null; }
    // a lockdown with you out of sight: they stop running about and look in every place you could be
    if (C.staged.on && S.combat && S.lastSeen && S.unseenFor > C.staged.sweepAfter && S.t - (S.sweepAt ?? -Infinity) > C.staged.sweepEvery) { S.sweepAt = S.t; sweep(S.lastSeen); }
    if (C.pursue && S.combat && S.lastSeen) for (const o of people) {
      if (!active(o) || !isGuard(o) || o.room || o.jobs?.length || (o.override === 'search' && o.task) || sees(o, player) < Infinity) continue;
      if (o.override !== 'pursue' || !o.task || S.t - (o.pursueAt ?? 0) > 3) { o.override = 'pursue'; o.pursueAt = S.t; const j = T.nearest(S.lastSeen.x + (rand() - 0.5) * 8, S.lastSeen.z + (rand() - 0.5) * 8); o.task = { kind: 'route', pts: T.findPath({ x: o.x, z: o.z }, j), i: 1, speed: 'run', anim: 'ready', loc: null }; }
    }
    stepTalk(dt);
  }
  // ---------------------------------------------------------------- overheard talk (data/talk.json): lines between people near you, and what you learn
  const learn = (ids) => { for (const id of ids ?? []) S.known.add(id); };
  function stepTalk(dt) {
    if (!C.talk.on) return; const min = S.t / 60;
    const near = (p) => p && active(p) && !p.challenge && (player.room || p.room ? together(p.room, player.room) : dist(p, player) <= C.talk.reach);
    if (!S.talkOn) {
      if (S.combat || S.searchLeft > 0) return;
      const sc = TALK.scenes.find((q) => !S.talkDone.has(q.id) && min >= q.from && min <= q.until && q.lines.every((l) => active(byId[l.who] ?? {})) && q.lines.some((l) => near(byId[l.who]))); if (!sc) return;
      S.talkOn = { sc, i: -1, left: 0 };
    }
    const K = S.talkOn; if ((K.left -= dt) > 0) return;
    if (!K.sc.lines.some((l) => near(byId[l.who])) || S.combat) { S.talkOn = null; return; } // walked away: they start again next time
    const l = K.sc.lines[++K.i];
    if (!l) { S.talkOn = null; S.talkDone.add(K.sc.id); learn(K.sc.learn); if (K.sc.note) { S.notes.push(K.sc.note); say(`Noted: ${K.sc.note}`); } return; }
    K.left = C.talk.lineSeconds; const who = byId[l.who]; who.talking = S.t + C.talk.lineSeconds; S.talks.push({ id: l.who, text: l.text, seconds: C.talk.lineSeconds });
  }

  function enterCombat() {
    if (S.combat) return;
    S.combat = true; S.searchLeft = 0;
    mark('lockdown'); for (const o of people) if (o.weapon) o.fireIn = Math.max(o.fireIn, C.aimSeconds);
    say('Shots and shouting: the leadership is being rushed to the truck!'); cause('combat', C.recap.combat);
    for (const p of people) if (p.vip && active(p)) toTruck(p);
  }
  /** The leadership in a lockdown: run for the truck and get on. */
  function toTruck(p) { p.override = 'evac'; routeTo(p, 'truck', 'run', 'idle', (q) => { q.boarded = true; }); }

  /** How much does observer o dislike what he sees of this subject (the player, or the freed comrade)? */
  function problem(o, sub, sus) {
    const d = C.debug.invisiblePlayer ? Infinity : sees(o, sub.at);
    let rate = 0, top = 0, reason = 'other';
    const add = (r, why) => { rate += r; if (r > top) { top = r; reason = why; } };
    if (d < Infinity) {
      const fit = outfits[sub.outfit] ?? outfits.hero, mine = outfits[o.outfit] ?? {}, sameChain = !!fit.chain && mine.chain === fit.chain;
      if (fit.suspicious && d <= sus.noticeAt) add(sus.civilian, sub.comrade ? 'comrade' : 'civilian');
      if (sameChain && fit.knownBy != null && mine.rank >= fit.knownBy && d <= fit.recognizeAt) add(sus.seenThrough, 'seen_through');
      if (sub.at.room && !rooms[sub.at.room].allowed.includes(sub.outfit)) add(sus.trespass, 'trespass');
      if (sameChain && mine.rank > fit.rank && d <= sus.questionAt) add(sus.questioned, 'questioned'); // a higher rank stops you
      if (sub.carrying) add(sus.carrying, 'carrying');
      if (sub.gun && !S.combat) add(sus.holdingGun, 'gun');
      if (sub.sprint) add(sus.sprinting, 'sprint');
    }
    return { rate, reason, d };
  }
  // the freed comrade is a subject too until he is over the wall: seen in rags he is a problem, in a disguise the rank rules apply
  const comradeAbout = () => { const c = byId.prisoner; return c && c.freed && c.alive && c.conscious && !c.escaped && !c.boarded ? c : null; };

  function perceive(dt) {
    const sus = C.suspicion;
    const mult = (S.warned ? sus.warnedMult : 1) * (1 + sus.alertnessStep * S.alertness);
    const comrade = comradeAbout();
    for (const o of people) {
      if (!active(o) || o.role === 'prisoner' || player.dead) continue;
      let best = problem(o, { at: player, outfit: player.outfit, carrying: !!player.carrying, gun: holdingGun(), sprint: player.gait === 'sprint' }, sus);
      if (comrade) { const c = problem(o, { at: comrade, outfit: comrade.outfit, comrade: true }, sus); if (c.rate > best.rate) best = c; }
      const { rate, reason, d } = best;
      if (rate > 0) {
        const boost = 1 + (sus.closeBoost - 1) * Math.max(0, 1 - d / C.vision.range);
        const room = o.room || player.room ? sus.roomMult : 1;
        o.suspicion = Math.min(1, o.suspicion + rate * boost * mult * room * dt);
        if (o.suspicion >= 1 && !o.alarmed) {
          if (!o.challenge) { o.challenge = { left: C.challenge.seconds, reason }; say(`${o.name}: You there, who are you?`); }
          else if ((o.challenge.left -= dt) <= 0) alarm(o, reason === 'carrying' ? 'A body! Stop right there!' : reason === 'comrade' ? 'The prisoner! He is escaping!' : 'Intruder! Guards!', reason);
        }
      } else if (!o.alarmed) {
        if (o.challenge) { o.challenge = null; o.suspicion = Math.min(o.suspicion, C.challenge.fallback); say(`${o.name} lets you go. For now.`); }
        o.suspicion = Math.max(0, o.suspicion - sus.decay * dt);
      }
    }
    // bodies lying in the open
    for (const b of people) {
      if (!down(b) || b.hidden || b.found || b.id === player.carrying) continue;
      for (const o of people) {
        if (o === b || sees(o, b) === Infinity) continue;
        b.found = true;
        if (b.accident) { say(`${o.name} finds ${b.name}. A terrible accident, surely.`); break; }
        S.stats.bodiesFound++; S.alertness = Math.min(C.suspicion.alertnessMax, S.alertness + 1);
        say(`${o.name} finds ${b.name}! Everyone's on edge now.`); cause('body', fill(C.recap.body, { who: o.name, body: b.name })); if (C.staged.on) { hunt({ x: b.x, z: b.z }); if (b.role !== 'target' && b.alive && o.role !== 'prisoner' && !o.vip) { S.wakes.push({ id: b.id, by: o.id, left: C.staged.wakeSeconds }); o.override = 'waking'; o.task = null; o.moving = null; o.anim = 'work'; o.heading = headingTo(o, b); } } else raiseSearch(); o.suspicion = Math.max(o.suspicion, 0.6);
        break;
      }
    }
  }

  function combat(dt) {
    if (!S.combat || player.dead) return;
    for (const o of people) {
      if (!active(o) || !o.weapon) continue;
      const d = sees(o, player);
      if (d > C.combat.gunRange) continue;
      if (C.pursue && isGuard(o)) { o.override = 'pursue'; o.task = null; o.moving = null; o.jobs = []; } // what he was searching no longer matters
      o.heading = headingTo(o, player); o.anim = 'aim';
      o.fireIn -= dt;
      if (o.fireIn > 0) continue;
      o.fireIn = C.combat.fireEvery * (C.aimSeconds ? 0.8 + rand() * 0.6 : 1);
      const g = C.gaits.find((q) => q.name === player.gait), odds = C.aimSeconds ? hitChance({ accuracy: C.combat.accuracy, dist: d, range: C.combat.gunRange, speed: g?.speed ?? 0, cover: player.gait === 'crouch' ? 0.25 : 0 }) : C.combat.accuracy, landed = rand() < odds;
      S.shots.push({ by: o.id, at: 'player', gun: o.weapon, hit: landed ? 'person' : null });
      if (landed) {
        player.hp--; player.hurtAt = S.t;
        if (player.hp <= 0) { player.dead = true; say(`${o.name} gets you. It's over.`); end('player_killed'); return; }
      }
    }
  }

  // ---------------------------------------------------------------- events
  const EVENTS = {
    convoy_arrives: () => say('The convoy rolls in. The general steps out to a trumpet nobody asked for.'),
    tribunal_opens: () => { const p = byId.prisoner; if (p && !p.freed) say('The tribunal opens. The general clears his throat for a long time.'); },
    verdict: () => { const p = byId.prisoner; if (p && p.alive && !p.freed) say('"GUILTY!" The general bangs the gavel so hard it breaks.'); else noticeMissing(); },
    execution: () => {
      const p = byId.prisoner, ex = byId.executioner;
      if (!p) return;
      if (p.freed || p.escaped) { noticeMissing(); return; }
      if (!p.alive) return;
      if (ex && active(ex) && dist(p, T.where('execution_post')) < 5) { p.alive = false; p.killedBy = 'execution'; p.found = true; say('The execution goes ahead. Your comrade is gone.'); }
      else { say('The execution is called off: nobody can find the sergeant. The general is livid.'); raiseSearch(); }
    },
    truck_departs: () => end('truck_departed'),
    cannon_salute: () => say('A cannon salute! Every bird in town leaves. For a few seconds nobody can hear a thing.'),
    fireworks: () => say('Fireworks for the general! Nobody will notice one more bang.'),
  };
  /** Things you loosened (day.accidents): on their event, whoever is under them has an accident. */
  function accidentEvent(id) {
    for (const a of day.accidents ?? []) {
      if (a.event !== id || !S.sabotaged.has(a.id)) continue; S.sabotaged.delete(a.id); S.sprung = [...(S.sprung ?? []), a.id]; let any = false;
      for (const v of a.victims.map((k) => byId[k]).filter(Boolean)) {
        if (!active(v) || (a.room ? v.room !== a.room : v.room || dist(v, T.where(a.at)) > a.radius)) continue;
        const from = { x: v.x, z: v.z, heading: v.heading, room: v.room };
        v.alive = false; v.accident = true; v.killedBy = 'accident'; v.task = null; v.moving = null; S.stats.accidents++; any = true; say(a.text.replace('{who}', v.name));
        if (a.lands) { const to = landing(a.lands); Object.assign(v, { x: to.x, z: to.z, heading: to.heading, room: null, at: null, anim: 'idle' }); } // he does not stay where he was: a fall ends somewhere
        if (a.throws) { const to = blown(v, T.where(a.at), a.throws, (a.victims.indexOf(v.id) - (a.victims.length - 1) / 2) * (a.fan ?? 0)); if (to) Object.assign(v, { ...to, room: null, at: null, anim: 'idle' }); } // and a blast throws him back
        S.felled[a.id] = [...(S.felled[a.id] ?? []), { id: v.id, from }];
      }
      if (!any) say(a.miss ?? 'Something breaks, and nobody is under it.');
    }
  }
  /** Where a fall ends (accident `lands`): `out` m in front of a building's street door, `side` m along it, facing away. */
  function landing({ place, out, side = 0 }) { const d = T.door(place), s = Math.sin(d.heading), c = Math.cos(d.heading); return { x: d.x + s * out + c * side, z: d.z + c * out - s * side, heading: d.heading }; }
  // thrown away from the blast (two side by side fan apart: turn), as far as there is open ground for it; he ends on his back, feet towards it
  function blown(v, from, far, turn) { const b = Math.atan2(v.x - from.x, v.z - from.z) + turn; for (const k of [1, 0.6, 0.3]) { const x = v.x + Math.sin(b) * far * k, z = v.z + Math.cos(b) * far * k; if (T.walkable(x, z)) return { x, z, heading: Math.atan2(-Math.sin(b), -Math.cos(b)) }; } return null; }
  function noticeMissing() {
    if (S.warned) return;
    S.warned = true; say('The prisoner is missing! The officers are furious, but dinner goes ahead.');
  }
  function poisonEvent(id) {
    for (const pz of poisonable) {
      if (pz.event !== id || !pz.poisoned || pz.used) continue;
      pz.used = true;
      for (const v of pz.victims.map((k) => byId[k]).filter(Boolean)) {
        if (!active(v) || v.room !== pz.room) continue;
        v.alive = false; v.accident = true; v.killedBy = 'poison'; S.stats.accidents++;
        say(`${v.name} tries the ${pz.label.toLowerCase()} and keels over.`);
      }
    }
  }
  function fireEvents() {
    const min = S.t / 60;
    for (const e of day.events) {
      if (e.at > min || S.fired.has(e.id)) continue;
      S.fired.add(e.id);
      S.known.add(e.id); if (e.loudSeconds) S.loudUntil = S.t + e.loudSeconds;
      EVENTS[e.id]?.(e); poisonEvent(e.id); accidentEvent(e.id);
      if (S.over) return;
    }
    // in an evacuation the truck leaves as soon as the general (or whatever's left of the leadership) is aboard
    if (S.combat && !S.over) {
      const vips = people.filter((p) => p.vip && p.alive && p.conscious);
      if (vips.length && vips.every((p) => p.boarded)) { S.evacBoardedAt ??= S.t; if (S.t - S.evacBoardedAt >= C.evac.boardSeconds) end('truck_departed'); }
      else S.evacBoardedAt = null; // somebody got off the truck's list (or the player took the last one down)
    }
  }

  // ---------------------------------------------------------------- the player
  function movePlayer(dt) {
    const { dx, dz } = player.input, m = Math.hypot(dx, dz);
    if (player.hiding) { player.gait = null; if (m > 0.6 && S.t - player.hidAt > 0.8) player.hiding = null; else return; } // a firm push brings you out
    if (m < C.stick.deadzone || player.dead || player.busy) { player.gait = null; return; }
    if (houseRun?.has(player.room)) { const g = C.gaits.find((q) => m <= q.upTo) ?? C.gaits.at(-1); player.gait = player.carrying ? 'walk' : g.name; if (houseRun.walk(dx / m, dz / m, Math.min(player.carrying ? C.speed.playerCarrying : g.speed, C.rooms.speedCap) * dt) === 'street') leaveRoom(); return; }
    if (player.room && roomGeometry(player.room)) { moveInRoom(dx / m, dz / m, m, dt); return; } // in a room the stick walks you round it
    if (player.room && C.rooms.exitReach != null) { player.gait = null; return; } // PLAY: you leave the balcony by its door, not over the rail with the stick
    if (player.room) player.room = null; // the balcony has no floor plan: moving steps you off it
    const g = C.gaits.find((q) => m <= q.upTo) ?? C.gaits.at(-1);
    player.gait = player.carrying ? 'walk' : g.name; // dragging a body is always a slow haul
    const sp = (player.carrying ? Math.min(g.speed, C.speed.playerCarrying) : g.speed) * dt;
    const nx = player.x + (dx / m) * sp, nz = player.z + (dz / m) * sp;
    player.heading = Math.atan2(dx, dz);
    if (T.walkable(nx, nz)) { player.x = nx; player.z = nz; }
    else if (T.walkable(nx, player.z)) player.x = nx;
    else if (T.walkable(player.x, nz)) player.z = nz;
    if (player.carrying) { const b = byId[player.carrying]; b.x = player.x; b.z = player.z; b.room = null; }
  }
  /** Walk inside a room on the engine's interior grid: slide along walls and furniture, and leave by walking out through the door gap. */
  function moveInRoom(ux, uz, m, dt) {
    const g = C.gaits.find((q) => m <= q.upTo) ?? C.gaits.at(-1), at = player.at ??= doorInside(player.room) ?? { x: 0, z: 0 };
    player.gait = player.carrying ? 'walk' : g.name;
    const sp = Math.min(g.speed, C.rooms.speedCap) * dt, nx = at.x + ux * sp, nz = at.z + uz * sp;
    player.heading = Math.atan2(ux, uz);
    if (roomOpen(player.room, nx, nz)) { at.x = nx; at.z = nz; }
    else if (roomOpen(player.room, nx, at.z)) at.x = nx;
    else if (roomOpen(player.room, at.x, nz)) at.z = nz;
    if (pastDoor(player.room, at.x, at.z)) leaveRoom();
  }
  /** Out of the room onto the street at its building's door. */
  function leaveRoom() { const d = T.door(rooms[player.room]?.place); if (d) player.heading = d.heading; player.room = null; player.at = null; }
  // where a dragged body lies: just behind the hero (as the renderer draws it), on walkable ground
  const behindPlayer = () => { const d = C.interact.dragBehind, x = player.x - Math.sin(player.heading) * d, z = player.z - Math.cos(player.heading) * d; return T.walkable(x, z) ? { x, z } : { x: player.x, z: player.z }; };
  /** Where people stand in the player's room (room frame), at their stations. */
  const seatsHere = () => (houseRun?.has(player.room) ? houseRun.here() : player.room && C.rooms.roomReach != null ? seats(player.room, people) : null);
  const reachable = (p, S0 = seatsHere()) => together(p.room, player.room) && (player.room ? !S0 || !S0.has(p.id) || !player.at || Math.hypot(S0.get(p.id).x - player.at.x, S0.get(p.id).z - player.at.z) <= C.rooms.roomReach : dist(p, player) <= C.interact.reach);
  const behind = (p) => angleDiff(headingTo(p, player), p.heading) > C.interact.behindDeg * DEG;
  const nearItem = (i) => i.holder == null && (i.room ? i.room === player.room : !player.room && dist(i, player) <= C.interact.reach);

  /** Lock the player into a timed action; done() applies its effect when it finishes. */
  function startBusy(type, targetId, illegal, done, why) {
    const secs = C.actionSeconds[type] ?? 0;
    player.input = { dx: 0, dz: 0 };
    if (secs <= 0) { done(); return; }
    player.busy = { type, targetId: targetId ?? null, left: secs, total: secs, illegal, done, why };
  }
  /** A clean action just finished: it counts toward flow when nobody can see you doing it. */
  function cleanAct(type, exceptId) {
    if (!C.flow.actions.includes(type)) return;
    if (witnesses(exceptId ? [exceptId] : []).length) { S.flow.count = 0; S.flow.left = 0; return; }
    S.flow.count++; S.flow.left = C.flow.window; S.flow.best = Math.max(S.flow.best, S.flow.count);
  }
  function stepFlow(dt) {
    const F = S.flow; if (F.count === 0) return;
    if ((F.left -= dt) <= 0 || witnesses().length) { F.count = 0; F.left = 0; } // idle too long, or seen
  }
  function stepBusy(dt) {
    const b = player.busy; if (!b) return;
    if (b.illegal) for (const o of witnesses([b.targetId])) alarm(o, b.why ?? 'What are you doing?', b.type);
    b.left -= dt; b.during?.(Math.min(1, 1 - b.left / b.total));
    if (b.left <= 0) { player.busy = null; b.done(); cleanAct(b.type, b.targetId); }
  }

  /** A tackle he sees coming: you wrestle, he throws you off, and then he shouts. Neither of you can do anything else meanwhile. */
  function struggle(p) {
    const seat = player.room ? seatsHere()?.get(p.id) : p, me = player.room ? player.at : player, R = C.struggle;
    const open = (x, z) => (houseRun?.has(player.room) ? houseRun.open(player.room, x, z) : player.room ? roomOpen(player.room, x, z) : T.walkable(x, z));
    let along = null, reel = 0; // the line from him to you, and how much of the way back is clear
    if (seat && me) {
      const d = Math.hypot(me.x - seat.x, me.z - seat.z), u = d > 1e-3 ? { x: (me.x - seat.x) / d, z: (me.z - seat.z) / d } : { x: Math.sin(p.heading), z: Math.cos(p.heading) };
      const put = (m) => ({ x: seat.x + u.x * m, z: seat.z + u.z * m });
      if (open(put(R.apart).x, put(R.apart).z)) { along = put; while (reel < R.reel - 1e-9 && open(put(R.apart + reel + 0.1).x, put(R.apart + reel + 0.1).z)) reel += 0.1; }
      player.heading = Math.atan2(-u.x, -u.z); if (!player.room) p.heading = Math.atan2(u.x, u.z);
    }
    p.seized = true; p.hold = true; p.task = null; p.moving = null; p.challenge = null; p.anim = 'idle';
    startBusy('struggle', p.id, true, () => { p.seized = false; p.hold = false; p.beat = -1; say(`${p.name} throws you off!`); if (S.combat && p.vip) toTruck(p); alarm(p, 'Get off me! Guards!', 'attacked'); }, 'He attacked him!');
    player.busy.reel = reel; player.busy.during = (k) => { if (along) { const q = along(R.apart + brokenReel(k) * (reel / R.reel)); me.x = q.x; me.z = q.z; } };
    return true;
  }
  function attack(p, kill) {
    const melee = heldItem()?.kind === 'melee';
    if (!(behind(p) || p.suspicion < 0.5 || melee) && C.actionSeconds.struggle > 0) return struggle(p);
    if (!(behind(p) || p.suspicion < 0.5 || melee)) { alarm(p, 'Get off me! Guards!', 'attacked'); return false; }
    p.seized = true; p.task = null; p.moving = null; p.anim = 'seized';
    player.heading = headingTo(player, p);
    startBusy(kill ? 'eliminate' : 'knockout', p.id, true, () => {
      p.seized = false; mark('takedown'); noise('thud', C.noise.thud);
      if (kill) { p.alive = false; p.killedBy = 'player'; } else p.conscious = false;
      say(kill ? `You take out ${p.name}.` : `You knock out ${p.name}.`);
    }, kill ? 'Murder!' : 'He attacked him!');
    return true;
  }

  // the player turns to aim, so any target in range and line of sight will do
  const canShoot = (p) => active(p) && !p.hidden && (player.room || p.room ? p.room === player.room : dist(p, player) <= C.combat.gunRange && lineClear(player, p));

  /** A wall you can climb from here: { id, x, z } where you land, or null (T.vaultWalls: { id, a, b, thick }). */
  function vaultPoint() {
    const V = C.vault;
    for (const w of T.vaultWalls ?? []) {
      const dx = w.b.x - w.a.x, dz = w.b.z - w.a.z, L2 = dx * dx + dz * dz || 1, t = ((player.x - w.a.x) * dx + (player.z - w.a.z) * dz) / L2;
      if (t < 0 || t > 1) continue;
      const fx = w.a.x + t * dx, fz = w.a.z + t * dz, off = Math.hypot(player.x - fx, player.z - fz); // off the wall's centre line
      if (off > V.reach + w.thick / 2) continue;
      const side = (player.x - fx) * -dz + (player.z - fz) * dx >= 0 ? 1 : -1, n = Math.hypot(dx, dz) || 1, k = -side * (w.thick / 2 + V.landing) / n;
      const lx = fx + -dz * k, lz = fz + dx * k;
      if (T.walkable(lx, lz)) return { id: w.id, x: lx, z: lz };
    }
    return null;
  }

  /** What the context button can do right now: [{ type, targetId?, itemId?, stashId?, room?, label }]. */
  function nearby() {
    if (S.over || player.dead || player.busy) return [];
    if (player.hiding) return [{ type: 'come_out', label: 'Come out' }].filter((n) => C.actions.includes(n.type));
    const out = [];
    for (const p of people) {
      if (p.boarded || p.escaped || p.hidden || !reachable(p)) continue;
      if (p.role === 'prisoner') {
        if (p.alive && !p.freed) {
          const caged = p.room === 'holding_cell';
          const guarded = people.some((e) => e.role === 'escort' && active(e) && dist(e, p) < 6 && !(p.room && e.room !== p.room));
          if (caged && !player.items.includes('cell_key')) out.push({ type: 'free', targetId: p.id, label: 'Free your comrade (needs the cell key)', disabled: true });
          else if (!caged && guarded) out.push({ type: 'free', targetId: p.id, label: 'Free your comrade (deal with his escort first)', disabled: true });
          else out.push({ type: 'free', targetId: p.id, label: 'Free your comrade' });
        }
        continue;
      }
      if (active(p)) {
        out.push({ type: 'knockout', targetId: p.id, label: `Tackle ${p.name}` });
        out.push({ type: 'eliminate', targetId: p.id, label: `Eliminate ${p.name}` });
      } else {
        if (p.outfit !== 'underwear' && p.outfit !== player.outfit) out.push({ type: 'take_outfit', targetId: p.id, label: `Take the ${outfits[p.outfit]?.label ?? p.outfit} outfit` });
        if (p.weapon ?? p.sidearm) out.push({ type: 'take_gun', targetId: p.id, label: `Take ${p.name}'s ${p.weapon ?? p.sidearm}` });
        if (!player.carrying) out.push({ type: 'drag', targetId: p.id, label: `Drag ${p.name}` });
      }
    }
    // ◀ dresses your freed comrade from a downed body, when both are in reach (first in the list so the pad offers it before taking the outfit yourself)
    const mate = comradeAbout();
    if (mate && !mate.hold && reachable(mate)) {
      for (const b of people) if (b !== mate && down(b) && !b.hidden && !b.boarded && b.outfit !== 'underwear' && b.outfit !== mate.outfit && reachable(b)) out.unshift({ type: 'dress_comrade', targetId: b.id, label: `Dress your comrade as a ${outfits[b.outfit]?.label.toLowerCase() ?? b.outfit}` });
    }
    if (player.carrying) {
      for (const [id, s] of Object.entries(stashes)) { // hiding comes before dropping, so the pad's ▼ hides when it can
        if (id.startsWith('$')) continue;
        const used = people.filter((p) => p.hidden && p.stash === id).length;
        if (used >= s.capacity) continue;
        const near = s.room ? player.room === s.room : !player.room && dist(T.where(id), player) <= C.interact.stashReach;
        if (near) out.push({ type: 'hide_body', stashId: id, label: `Hide the body in the ${s.kind}` });
      }
      // quick hide (J, 23:41): anywhere outdoors that nobody can see you, tuck the body out of sight right here
      if (!player.room && !out.some((n) => n.type === 'hide_body') && witnesses([player.carrying]).length === 0) out.push({ type: 'hide_body', stashId: 'cover', label: 'Hide the body here' });
      out.push({ type: 'drop', label: 'Drop the body' });
    }
    for (const i of items) if (nearItem(i)) out.push({ type: 'pick_up', itemId: i.id, label: `Pick up ${i.label}` });
    const held = heldItem();
    if (held?.kind === 'poison') for (const pz of poisonable) if (pz.room === player.room && !pz.poisoned) out.push({ type: 'use_item', itemId: held.id, targetId: pz.id, label: `Poison the ${pz.label.toLowerCase()}` });
    if (held?.kind === 'distraction') out.push({ type: 'use_item', itemId: held.id, label: `Throw the ${held.label.toLowerCase()}` });
    if (held?.kind === 'gun') for (const p of people) if (canShoot(p)) out.push({ type: 'shoot', targetId: p.id, label: `Shoot ${p.name}` });
    if (!player.room) for (const [k, r] of Object.entries(rooms)) if (!k.startsWith('$') && (houseRun ? !houseRun.has(k) || k === 'hall' : k !== 'hall') && dist(T.room(k).door, player) <= C.interact.doorReach) out.push({ type: 'enter', room: k, label: k === 'hall' ? 'Go into the house' : `Go into the ${k.replace(/_/g, ' ')}` });
    if (!player.room && !player.carrying) { const v = vaultPoint(); if (v) out.push({ type: 'vault', wallId: v.id, label: 'Climb over the wall' }); }
    for (const a of day.accidents ?? []) { // loosen something heavy
      if (S.sabotaged.has(a.id) || S.fired.has(a.event)) continue;
      const here = a.room ? player.room === a.room && (!a.spot || !player.at || Math.hypot(a.spot[0] - player.at.x, a.spot[1] - player.at.z) <= 1.9) : !player.room && dist(T.where(a.at), player) <= (a.reach ?? 2.4);
      if (here) out.push({ type: 'sabotage', itemId: a.id, label: a.label });
    }
    if (C.hide.on && !player.carrying) for (const [id, st] of Object.entries(stashes)) {
      if (id.startsWith('$') || people.filter((p) => p.hidden && p.stash === id).length >= st.capacity) continue;
      const spot = st.room ? hideSpot(st.room) : null, near = st.room ? together(player.room, st.room) && (!spot || !player.at || Math.hypot(spot.x - player.at.x, spot.z - player.at.z) <= C.hide.reach) : !player.room && dist(T.where(id), player) <= C.hide.reach;
      if (near) out.push({ type: 'hide_self', stashId: id, label: `Hide in the ${st.kind}` });
    }
    if (!houseRun) for (const q of T.data.passages ?? []) if (player.room === q.from && (!player.at || Math.hypot(q.at[0] - player.at.x, q.at[1] - player.at.z) <= 1.4)) out.push({ type: 'pass', room: q.to, label: q.label });
    if (gunHeld() && !player.carrying) out.push(player.drawn ? { type: 'holster', label: 'Put the gun away' } : { type: 'draw', label: `Draw the ${gunHeld().label.toLowerCase()}` });
    { const near = C.rooms.exitReach, house = houseRun?.has(player.room), d = near != null && player.room && player.at && !house ? doorInside(player.room) : null; // PLAY: only from the street door (the balcony has its own door)
      if (house) { if (houseRun.atDoor()) out.push({ type: 'exit', label: 'Step outside' }); } else if (player.room && (near == null || (d && Math.hypot(d.x - player.at.x, d.z - player.at.z) <= near))) out.push({ type: 'exit', label: 'Step outside' }); }
    if (byId.general && down(byId.general)) for (const k of day.player.exfil ?? []) if (!player.room && dist(W(k), player) <= C.interact.doorReach) out.push({ type: 'exfil', label: 'Slip away over the wall' });
    return out.filter((n) => C.actions.includes(n.type));
  }

  /** The room's hiding place (3D_engine's hide_* spot), room frame. */
  function hideSpot(room) { const g = roomGeometry(room); return g?.spots.find((q) => q.verb === 'hide') ?? null; }
  /** Just inside a passage: a clear step from it toward the room's middle. */
  function stepIn(room, at) { for (const k of [0.8, 0.65, 0.5, 0.3]) if (roomOpen(room, at[0] * k, at[1] * k)) return { x: at[0] * k, z: at[1] * k }; return doorInside(room); }
  /**
   * A shot along a ray: a = { ray: { o, d }, targets: [{ id, x, y, z }] } in the frame you are standing in (the renderer sends the
   * people where they are drawn: at their stations, up on the balcony). Loud: everyone in range is on full alert, unless
   * something louder is going on.
   */
  function fire(a) {
    const g = gunHeld(); if (!C.actions.includes('fire') || !g || !player.drawn || player.hiding || player.carrying || player.busy || player.coolIn > 0 || !a.ray) return false;
    const G = gunSpec(g); if (g.rounds <= 0) { say('Click. Empty.'); player.coolIn = 0.5; return false; }
    g.rounds--; player.coolIn = G.cooldown; S.stats.shots++; player.heading = Math.atan2(a.ray.d.x, a.ray.d.z); mark('shot');
    const can = (a.targets ?? []).filter((q) => { const o = byId[q.id]; return o && o.alive && !o.hidden && !o.boarded && !o.escaped && o.role !== 'prisoner'; }).map((q) => ({ ...q, down: !byId[q.id].conscious }));
    const h = shotHit(a.ray, can, { range: G.range, blocked: player.room && player.room !== 'balcony' ? null : (x, z) => !T.seesThrough(x, z) }, player.room === 'balcony' ? { ...SHOOTER, wallTop: C.guns.fromAbove } : SHOOTER), o = h.id ? byId[h.id] : null;
    S.shots.push({ by: 'player', at: h.id, gun: g.gun, hit: o ? 'person' : h.dist < G.range ? 'wall' : null, zone: h.zone, end: h.at });
    if (o) {
      o.task = null; o.moving = null; o.challenge = null; const kill = h.zone !== 'legs' || C.guns.legs !== 'down';
      if (kill) { o.alive = false; o.killedBy = 'player'; if (o.role === 'target' && o.room === 'balcony') S.balconyShot = true; } else o.conscious = false;
      o.shot = { x: a.ray.o.x, z: a.ray.o.z }; say(kill ? `You hit ${o.name}.` : `${o.name} goes down holding his leg.`);
    }
    const quiet = loud(); noise('bang', G.noise); if (quiet) S.coveredShots = (S.coveredShots ?? 0) + 1;
    const heard = people.filter((q) => active(q) && q.role !== 'prisoner' && q !== o && (quiet ? sees(q, player) < Infinity : player.room || q.room ? true : dist(q, player) <= G.noise));
    if (!quiet) S.alertness = C.suspicion.alertnessMax;
    for (const q of heard.slice(0, 1)) alarm(q, 'Gunfire!', 'gunfire'); for (const q of heard) { q.suspicion = 1; q.alarmed = true; q.challenge = null; }
    if (heard.length) { S.lastSeen = { x: player.x, z: player.z, room: player.room }; enterCombat(); }
    return true;
  }

  /** The player does something. Returns true if it happened. */
  function act(a) {
    if (S.over || player.dead || !a) return false;
    if (player.busy) return false; // locked into an action
    if (a.type === 'fire') return fire(a);
    const p = a.targetId ? byId[a.targetId] : null;
    const ok = nearby().find((n) => n.type === a.type && (n.targetId ?? null) === (a.targetId ?? null) && (n.itemId ?? null) === (a.itemId ?? null) && (n.stashId ?? null) === (a.stashId ?? null) && (n.room ?? null) === (a.room ?? null) && (n.wallId ?? null) === (a.wallId ?? null) && !n.disabled);
    switch (a.type) {
      case 'move': player.input = { dx: +a.dx || 0, dz: +a.dz || 0 }; return true;
      case 'equip': if (player.items.includes(a.itemId)) { player.held = a.itemId; return true; } return false;
    }
    if (!ok) return false;
    if (C.flow.instant.includes(a.type)) cleanAct(a.type);
    switch (a.type) {
      case 'knockout': return attack(p, false);
      case 'eliminate': return attack(p, true);
      case 'take_outfit': {
        startBusy('take_outfit', p.id, true, () => {
          player.outfit = p.outfit; p.outfit = 'underwear'; S.worn.add(player.outfit);
          for (const id of p.carries.splice(0)) { player.items.push(id); itemById[id].holder = 'player'; }
          say(`You're now dressed as a ${outfits[player.outfit]?.label.toLowerCase() ?? player.outfit}.`);
        }, 'Why is he undressing that man?');
        return true;
      }
      case 'dress_comrade': {
        const mate = comradeAbout(); mate.hold = true; mate.moving = null; // he stands still while you change his clothes
        startBusy('dress_comrade', p.id, true, () => {
          mate.hold = false; mate.outfit = p.outfit; p.outfit = 'underwear';
          say(`Your comrade is now dressed as a ${outfits[mate.outfit]?.label.toLowerCase() ?? mate.outfit}.`);
        }, 'Why is he undressing that man?');
        return true;
      }
      case 'take_gun': {
        const gun = p.weapon ?? p.sidearm, id = `${gun}_${p.id}`, old = gunHeld();
        items.push(itemById[id] = { id, kind: 'gun', gun, rounds: C.guns[gun]?.rounds ?? 5, label: gun === 'rifle' ? 'Rifle' : 'Pistol', holder: 'player' });
        if (p.weapon) p.weapon = null; else p.sidearm = null;
        if (old?.gun === gun && old.gun) { old.rounds += itemById[id].rounds; itemById[id].used = true; say(`You take the ${gun}'s rounds.`); player.drawn = true; return true; } // the same gun again: its ammunition
        if (old) { player.items = player.items.filter((x) => x !== old.id); old.used = true; }
        player.items.push(id); player.held = id; player.drawn = true; say(`You have a ${gun}. It is very loud.`); return true;
      }
      case 'vault': { const v = vaultPoint(); startBusy('vault', null, false, () => { player.x = v.x; player.z = v.z; }); return true; }
      case 'holster': player.drawn = false; return true;
      case 'draw': player.drawn = true; return true;
      case 'hide_self': { const who = witnesses().filter((o) => active(o)); player.hiding = a.stashId; sawYouHide(who); } player.hidAt = S.t; player.gait = null; player.input = { dx: 0, dz: 0 }; { const st = stashes[a.stashId]; if (!st.room) { const w = T.where(a.stashId); player.heading = headingTo(player, w); } } say('You keep very still.'); return true;
      case 'come_out': player.hiding = null; return true;
      case 'pass': { const came = player.room; player.room = a.room; const back = (T.data.passages ?? []).find((q) => q.from === a.room && q.to === came) ?? null; /* you come out at the door back to where you were */ player.at = back ? stepIn(a.room, back.at) : doorInside(a.room); player.heading = player.at ? headingTo(player.at, { x: 0, z: 0 }) : 0; /* the balcony has no floor to walk: one spot */ return true; }
      case 'sabotage': { const q = day.accidents.find((x) => x.id === a.itemId); startBusy('sabotage', null, true, () => { S.sabotaged.add(q.id); say(q.done); }, 'What are you doing to that?'); return true; }
      case 'drag': player.carrying = p.id; p.room = null; return true;
      case 'drop': { const b = byId[player.carrying], at = behindPlayer(); b.x = at.x; b.z = at.z; player.carrying = null; return true; } // where it was drawn, not thrown
      case 'hide_body': {
        const b = byId[player.carrying];
        startBusy('hide_body', b.id, false, () => { // still carrying while it plays, so anyone who sees it reacts to that
          b.hidden = true; b.stash = a.stashId;
          const at = a.stashId === 'cover' ? behindPlayer() : T.where(a.stashId); b.x = at.x; b.z = at.z;
          b.room = stashes[a.stashId]?.room ?? null; player.carrying = null;
          say(`${b.name} is out of sight.`);
        });
        return true;
      }
      case 'pick_up': { const i = itemById[a.itemId]; i.holder = 'player'; player.items.push(i.id); player.held = i.id; say(`Picked up: ${i.label}.`); return true; }
      case 'use_item': {
        const i = itemById[a.itemId];
        if (i.kind === 'poison') {
          const pz = poisonable.find((x) => x.id === a.targetId);
          startBusy('poison', pz.id, true, () => {
            pz.poisoned = true; i.used = true;
            player.items = player.items.filter((x) => x !== i.id); player.held = null;
            say(`You tip the poison into the ${pz.label.toLowerCase()}.`);
          }, 'What did you put in there?');
          return true;
        }
        if (i.kind === 'distraction') {
          player.items = player.items.filter((x) => x !== i.id); player.held = null; i.used = true;
          const at = { x: player.x + Math.sin(player.heading) * 6, z: player.z + Math.cos(player.heading) * 6 };
          const spot = T.walkable(at.x, at.z) ? at : { x: player.x, z: player.z };
          const pulled = people.filter((o) => active(o) && !o.vip && o.role !== 'bodyguard' && o.role !== 'prisoner' && !o.room && dist(o, spot) <= C.distraction.radius)
            .sort((a1, b1) => dist(a1, spot) - dist(b1, spot)).slice(0, C.distraction.pulls);
          for (const o of pulled) {
            o.override = 'investigate';
            const pts = T.findPath({ x: o.x, z: o.z }, spot);
            o.task = { kind: 'route', pts, i: 1, speed: 'walk', anim: 'idle', loc: null, onArrive: (q) => { q.task = { kind: 'wait', left: C.distraction.seconds, then: () => { q.override = null; q.beat = -1; } }; } };
          }
          say(pulled.length ? `BANG! ${pulled.map((o) => o.name).join(' and ')} go to look.` : 'BANG! Nobody comes.');
          return true;
        }
        return false;
      }
      case 'shoot': {
        S.stats.shots++; player.heading = headingTo(player, p);
        for (const o of people) if (active(o) && (player.room ? o.room === player.room : !o.room && dist(o, player) <= C.combat.hearShot)) alarm(o, 'Gunfire!', 'gunfire');
        enterCombat();
        if (rand() < C.combat.accuracy) { p.alive = false; p.killedBy = 'player'; p.task = null; say(`You hit ${p.name}.`); } else say('You miss.');
        return true;
      }
      case 'free': {
        p.task = null; p.moving = null; p.override = 'freeing'; // he waits while you work the lock or the ropes
        startBusy('free', p.id, true, () => {
          p.freed = true;
          if (C.freedPrisoner.follow) { comradeRun.start(p, people); say('You get your comrade free. He is right behind you: get him to the wall.'); if (S.t / 60 >= (day.events.find((e) => e.id === 'verdict')?.at ?? Infinity)) noticeMissing(); return; }
          p.room = null; p.override = 'freed';
          routeTo(p, C.freedPrisoner.exitTo, 'walk', 'idle', (q) => { q.escaped = true; say('Your comrade slips over the wall. One less thing to worry about.'); });
          say('You get your comrade free. He limps off toward the wall.');
          if (S.t / 60 >= (day.events.find((e) => e.id === 'verdict')?.at ?? Infinity)) noticeMissing();
        }, 'The prisoner is escaping!');
        return true;
      }
      case 'enter': { player.room = a.room; player.heading = Math.PI; /* room frame: facing in from the door */ player.at = houseRun && a.room === 'hall' ? { ...HOUSE.inside } : doorInside(a.room); const d = T.room(a.room).door; player.x = d.x; player.z = d.z; return true; }
      case 'exit': leaveRoom(); return true;
      case 'exfil': end('exfil'); return true;
    }
    return false;
  }

  // ---------------------------------------------------------------- objectives, score, the end
  function objectives() {
    return day.objectives.map((o) => {
      let status = 'open';
      if (o.target) { const t = byId[o.target]; if (t && down(t)) status = 'done'; else if (S.over && (t?.boarded || S.truckGone)) status = 'failed'; }
      if (o.id === 'free_prisoner') { const p = byId.prisoner; status = p?.escaped || (p?.freed && p?.alive) ? 'done' : p && !p.alive ? 'failed' : 'open'; }
      if (S.over && status === 'open') status = 'failed';
      return { id: o.id, label: o.label, primary: !!o.primary, status };
    });
  }
  function scoreRun() {
    const sc = C.score, obj = objectives(), parts = {};
    for (const o of obj) if (o.status === 'done') parts[o.id] = sc[o.id] ?? 0;
    const hurt = people.filter((p) => p.role !== 'target' && p.role !== 'prisoner');
    parts.nonTargetKilled = hurt.filter((p) => !p.alive && p.killedBy === 'player').length * sc.nonTargetKilled;
    parts.nonTargetKnockedOut = hurt.filter((p) => p.alive && !p.conscious).length * sc.nonTargetKnockedOut;
    parts.alarms = S.stats.alarms * sc.alarm; parts.bodiesFound = S.stats.bodiesFound * sc.bodyFound; parts.shots = S.stats.shots * sc.shotFired;
    parts.accidents = people.filter((p) => p.role === 'target' && p.accident).length * sc.accident;
    const total = Object.values(parts).reduce((a, b) => a + b, 0);
    // Silent Assassin: the general down, never spotted, no body found, no shots, nobody killed who wasn't a target
    // (tackling bystanders for their clothes is allowed; it only costs points)
    const clean = down(byId.general ?? { alive: true, conscious: true }) && S.stats.alarms === 0 && S.stats.bodiesFound === 0 && S.stats.shots === 0 && hurt.every((p) => p.alive);
    const rating = player.dead ? 'Killed in action' : clean ? 'Silent Assassin' : C.ratings.find((r) => total >= r.min).label;
    return { total, parts, rating, clean };
  }
  /** 'complete' once the general is down (however the run ends), 'killed' if you died, else 'truck_left'. */
  const result = (reason) => (down(byId.general ?? { alive: true, conscious: true }) ? 'complete' : reason === 'player_killed' ? 'killed' : 'truck_left');
  /** The next thing to do, in words (null when there is nothing to say). */
  const prompt = () => (!S.over && !player.dead && byId.general && down(byId.general) ? C.prompts.slipAway : null);
  /** The cause chain: first spotter and why, alarm, bodies found, combat, then how it ended. */
  function recap(reason) {
    const out = []; let spotted = false, alarmed = false;
    for (const c of S.causes) {
      if (c.kind === 'spotted') { if (spotted) continue; spotted = true; }
      if (c.kind === 'alarm') { if (alarmed) continue; alarmed = true; }
      out.push(c);
    }
    const last = out.slice(0, C.recap.maxLines - 1);
    return [...last, { min: +(S.t / 60).toFixed(2), kind: 'end', text: C.recap.ends[reason] ?? 'Mission over.' }];
  }
  function end(reason) {
    if (S.over) return;
    if (reason === 'truck_departed') { S.truckGone = true; for (const p of people) if (p.vip && active(p) && !p.boarded) p.boarded = true; }
    S.over = { reason, minute: +(S.t / 60).toFixed(2) };
    Object.assign(S.over, { result: result(reason), objectives: objectives(), score: scoreRun(), recap: recap(reason) });
    S.over.report = { path: [...S.path, [+player.x.toFixed(1), +player.z.toFixed(1)]], marks: [...S.marks], worn: [...S.worn], notes: [...S.notes] };
    S.over.challenges = challengesDone({ over: S.over, people, stats: S.stats, worn: S.worn, sprung: S.sprung ?? [], coveredShots: S.coveredShots ?? 0, balconyShot: !!S.balconyShot, start: opts.start ?? null });
    say(reason === 'exfil' ? 'You slip away over the wall.' : reason === 'truck_departed' ? 'The truck rumbles out through the gate.' : 'Mission over.');
  }

  // ---------------------------------------------------------------- the loop
  function step(dt) {
    S.t += dt;
    movePlayer(dt); stepBusy(dt); stepFlow(dt); stepSystems(dt);
    for (const p of people) stepPerson(p, dt);
    perceive(dt); combat(dt);
    if (S.searchLeft > 0) S.searchLeft -= dt;
    if (!S.over) fireEvents();
    if (!S.over && S.t >= day.lengthMin * 60) end('truck_departed');
  }
  /** Where the camera should look, from a fixed priority list (null = just follow the street). */
  function focus() {
    if (player.dead || S.over) return null;
    const pt = (kind, p) => ({ kind, id: p.id ?? null, x: p.x, z: p.z });
    if (S.combat) { // 1. the gun aimed at you
      const g = people.filter((o) => active(o) && o.weapon && o.anim === 'aim' && sees(o, player) <= C.combat.gunRange).sort((a, b) => dist(a, player) - dist(b, player))[0];
      if (g) return pt('gun', g);
    }
    const w = people.filter((o) => active(o) && o.role !== 'prisoner' && o.suspicion >= C.focus.suspicious).sort((a, b) => b.suspicion - a.suspicion)[0];
    if (w) return pt('watcher', w); // 2. a suspicious watcher
    const t = people.filter((o) => o.role === 'target' && active(o) && !o.hidden && o.room === player.room && dist(o, player) <= C.focus.targetRange).sort((a, b) => dist(a, player) - dist(b, player))[0];
    if (t) return pt('target', t); // 3. a target within range
    if (player.carrying) { // 4. the nearest free stash while carrying
      const free = Object.entries(stashes).filter(([k, s]) => !k.startsWith('$') && people.filter((p) => p.hidden && p.stash === k).length < s.capacity)
        .map(([k]) => ({ id: k, ...T.where(k) })).sort((a, b) => dist(a, player) - dist(b, player))[0];
      if (free) return pt('stash', free);
    }
    return null; // 5. follow the street
  }
  function snapshot(drain = true) {
    const anyWary = people.some((o) => active(o) && o.suspicion >= 0.5);
    S.alert = S.combat ? 'combat' : S.searchLeft > 0 ? 'search' : anyWary ? 'suspicious' : 'calm';
    const log = S.log, noises = S.noises, shots = S.shots, talks = S.talks; if (drain) { S.log = []; S.noises = []; S.shots = []; S.talks = []; }
    const g = gunHeld();
    return {
      clockMin: +(S.t / 60).toFixed(3), alert: S.alert, alertness: S.alertness, warned: S.warned, over: S.over, log,
      people: people.map((p) => ({ id: p.id, name: p.name, role: p.role, rank: p.rank, outfit: p.outfit, x: p.x, z: p.z, heading: p.heading, room: p.room,
        anim: down(p) ? 'down' : p.climb ? 'climb' : p.seized ? 'seized' : p.moving ?? p.anim, seized: !!p.seized, alive: p.alive, conscious: p.conscious, hidden: p.hidden, boarded: p.boarded, escaped: p.escaped, freed: p.freed,
        sidearm: p.sidearm, alarmed: p.alarmed, talking: p.talking > S.t, shot: p.shot ?? null, at: p.at ? { ...p.at } : null, climb: p.climb ? { t: +p.climb.t.toFixed(3), ...C.freedPrisoner.climb } : null, accident: p.accident, override: p.override, suspicion: +p.suspicion.toFixed(3), challenge: p.challenge ? { progress: +(1 - p.challenge.left / C.challenge.seconds).toFixed(3), seconds: C.challenge.seconds } : null, weapon: p.weapon })),
      player: { x: player.x, z: player.z, at: player.at ? { ...player.at } : null, heading: player.heading, room: player.room, outfit: player.outfit, hp: player.hp, item: player.held, items: [...player.items], carrying: player.carrying, dead: player.dead, gait: player.gait, hiding: player.hiding, gun: g ? { id: g.id, gun: g.gun ?? 'rifle', rounds: g.rounds ?? 0, drawn: player.drawn, ready: player.coolIn <= 0 } : null, hurtAgo: S.t - player.hurtAt,
        busy: player.busy ? { type: player.busy.type, targetId: player.busy.targetId, progress: +(1 - player.busy.left / player.busy.total).toFixed(3), seconds: player.busy.total, ...(player.busy.reel != null ? { reel: player.busy.reel } : {}) } : null },
      // loose items only while picking up is allowed (tonight's MVP has no items: no markers to tease the player)
      items: (C.actions.includes('pick_up') ? items : []).filter((i) => i.holder == null && !i.used).map((i) => ({ id: i.id, kind: i.kind, label: i.label, x: i.x, z: i.z, room: i.room })),
      // every stash with where it is and how full, so the renderer can show the nearest ones while you carry a body
      stashes: Object.entries(stashes).filter(([k]) => !k.startsWith('$')).map(([id, st]) => { const at = T.where(id); return { id, kind: st.kind, x: at.x, z: at.z, room: st.room ?? null, capacity: st.capacity, used: people.filter((p) => p.hidden && p.stash === id).length }; }),
      // 0.0.07: what the renderer draws and sounds (drained like the log), the stage of the alert, what you know of the day, where your clothes may go
      noises, shots, talks, stage: S.combat ? 'lockdown' : S.searchLeft > 0 ? 'hunting' : anyWary ? 'suspicious' : 'calm', loud: loud(), sabotaged: [...S.sabotaged], sprung: S.sprung ?? [], felled: { ...S.felled }, notes: [...S.notes],
      timeline: { length: day.lengthMin, events: day.events.filter((e) => e.label).map((e) => ({ id: e.id, at: e.at, label: e.label, tone: e.tone, known: S.known.has(e.id) })) },
      areas: Object.keys(rooms).filter(isRoom).map((k) => ({ room: k, place: rooms[k].place, ok: rooms[k].allowed.includes(player.outfit) })),
      objectives: objectives(), stats: { ...S.stats }, prompt: prompt(), focus: focus(), flow: { count: S.flow.count, left: +S.flow.left.toFixed(2), window: C.flow.window, best: S.flow.best }, entry: { x: entry.x, z: entry.z },
      // the evacuation: null until the shooting starts; then whether everyone's aboard and how long until the truck leaves (null while they're still running)
      evac: S.combat ? { boarded: S.evacBoardedAt != null, leavesIn: S.evacBoardedAt != null ? +Math.max(0, C.evac.boardSeconds - (S.t - S.evacBoardedAt)).toFixed(1) : null } : null,
    };
  }
  /** Advance by game seconds (no time scale), in steps no longer than SIM.step. */
  function advance(gameSeconds) {
    let left = Math.max(0, gameSeconds);
    while (left > 1e-9 && !S.over) { const dt = Math.min(C.step, left); step(dt); left -= dt; }
  }
  function tick(dtSeconds) {
    advance(Math.max(0, dtSeconds) * C.timeScale);
    return snapshot();
  }
  /** Debug/test hook: put the player somewhere (a location key or {x, z}). */
  function teleport(to) {
    if (typeof to === 'string') { const at = place(to); player.x = at.x; player.z = at.z; player.room = at.room; }
    else { player.x = to.x; player.z = to.z; player.room = to.room ?? null; }
    player.at = player.room ? (to.inside && (houseRun?.has(player.room) || roomOpen(player.room, to.inside.x, to.inside.z)) ? { ...to.inside } : player.room === 'hall' ? { ...HOUSE.inside } : player.room === 'balcony' && houseRun ? { x: 0, z: 0 } : doorInside(player.room)) : null; // inside: a spot in the room's own frame (tests, dev)
    return snapshot();
  }
  /** Debug/test hook: { outfit, items: [ids], invisible: bool }. */
  function debug(o = {}) {
    if (o.outfit) player.outfit = o.outfit;
    for (const id of o.items ?? []) { const i = itemById[id]; if (i) { i.holder = 'player'; if (!player.items.includes(id)) player.items.push(id); player.held = id; } }
    if (o.invisible != null) C.debug.invisiblePlayer = !!o.invisible;
    return snapshot(false);
  }
  return {
    tick, advance, act, nearby, teleport, debug, town: T, config: C, get state() { return snapshot(false); },
    get time() { return S.t; }, get over() { return !!S.over; }, forgetLog() { S.log = []; },
  };
}

/**
 * Build a run. opts: { seed, config (deep-merged into SIM), day, outfits, town }.
 * Every act, teleport and debug call is logged with its sim time (`sim.inputs`), so `sim.rewind(t)` can rebuild the run
 * from the seed and replay the log up to t. Speed is `sim.config.timeScale` (game seconds per real second); it is not
 * part of the log, so rewinding keeps whatever speed is set.
 */
export function createSim(opts = {}) {
  const C = mergeConfig(SIM, opts.config); C.debug = { ...C.debug }; // per-run copy: debug() may change it
  const debug0 = { ...C.debug };
  let core = buildSim(opts, C);
  const run = { ...opts, town: core.town }; // rebuilding reuses the town (its walk grid is the slow part)
  let inputs = []; // { t, kind: 'act' | 'teleport' | 'debug', arg } in sim seconds, in order
  let lastMove = null;
  const clone = (v) => (v == null ? v : JSON.parse(JSON.stringify(v)));
  const log = (kind, arg) => { if (!core.over) inputs.push({ t: core.time, kind, arg }); };

  function act(a) {
    // a held stick sends the same move every frame: log only changes
    const mv = a?.type === 'move' ? `${+a.dx || 0},${+a.dz || 0}` : null;
    if (mv == null || mv !== lastMove) log('act', clone(a));
    if (a?.type === 'move') lastMove = mv; else if (a?.type) lastMove = null; // anything else may change what a move means (busy, doors)
    return core.act(a);
  }
  const teleport = (to) => { log('teleport', typeof to === 'string' ? to : { x: to.x, z: to.z, room: to.room ?? null, ...(to.inside ? { inside: { ...to.inside } } : {}) }); return core.teleport(to); };
  const debug = (o = {}) => { log('debug', clone(o)); return core.debug(o); };

  /** Go back to sim time t (seconds): rebuild from the seed and replay every logged input up to t. Returns the state. */
  function rewind(t) {
    const target = Math.min(Math.max(0, +t || 0), core.time);
    const keep = inputs.filter((e) => e.t <= target + 1e-9);
    C.debug = { ...debug0 };
    core = buildSim(run, C);
    for (const e of keep) {
      core.advance(e.t - core.time);
      if (e.kind === 'act') core.act(e.arg); else if (e.kind === 'teleport') core.teleport(e.arg); else core.debug(e.arg);
    }
    core.advance(target - core.time);
    core.forgetLog();
    inputs = keep; lastMove = null;
    for (let i = keep.length - 1; i >= 0; i--) if (keep[i].kind === 'act' && keep[i].arg?.type === 'move') { lastMove = `${+keep[i].arg.dx || 0},${+keep[i].arg.dz || 0}`; break; }
    return core.state;
  }

  return {
    tick: (dt) => core.tick(dt), act, nearby: () => core.nearby(), teleport, debug, rewind,
    town: core.town, config: C, get state() { return core.state; },
    /** Sim seconds so far (rewind(t) goes to any t from 0 to here). */
    get time() { return core.time; },
    /** The input log: { t, kind, arg }, in order. Read-only. */
    get inputs() { return inputs; },
  };
}

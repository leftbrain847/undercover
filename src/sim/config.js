// Every tunable number in the sim. Override any of them with createSim({ config: { ... } }) (deep-merged).
export const SIM = {
  timeScale: 1, // game seconds per real second (20-minute run at 1)
  step: 0.2, // s: the sim advances in steps no longer than this

  speed: { walk: 1.4, march: 1.0, run: 3.2, player: 2.4, playerCarrying: 1.1, injured: 0.8 }, // m/s (player: legacy, unused now that gaits decide)
  // the player's gait by how far the stick is pushed (0 to 1): below deadzone you stand still, then the first tier whose
  // upTo covers the push. Carrying a body caps you at speed.playerCarrying.
  stick: { deadzone: 0.15 },
  // inside a room you walk on the engine's interior walk grid (walls and furniture stop you, the door gap lets you out). `roomReach`:
  // null = everyone in the room is in reach (as before); a number = only within that many metres of their station.
  rooms: { roomReach: null, speedCap: 2.6 }, // m, m/s: a walk, rooms are small
  gaits: [{ name: 'crouch', upTo: 0.25, speed: 0.7 }, { name: 'walk', upTo: 0.45, speed: 1.4 }, { name: 'jog', upTo: 0.8, speed: 3.2 }, { name: 'sprint', upTo: Infinity, speed: 5.5 }], // m/s
  arriveAt: 0.35, // m: close enough to a route point
  followSlack: 0.6, // m: a follower stops when this close to its slot

  crouch: { noticeMult: 0.6 }, // crouch-walking (a light stick push, half the walking speed): watchers see you from 0.6x as far
  vision: { range: 18, fovDeg: 120, losStep: 0.5 }, // m, degrees, m between line-of-sight samples
  suspicion: {
    // per second while the problem is in view; scaled up the closer the player is (see closeBoost)
    civilian: 0.4, // wearing your own clothes (or rags) near anyone
    seenThrough: 0.9, // someone who knows the real wearers sees through your outfit
    trespass: 0.5, // in a room your outfit doesn't belong in
    questioned: 0.15, // a higher rank stops you up close
    carrying: 1.5, // seen carrying a body
    sprinting: 0.12, // seen sprinting (anywhere in view): a little, since running draws the eye
    holdingGun: 0.6, // seen with a gun drawn while not in combat
    closeBoost: 1.5, // multiplier at 0 m, falling to 1 at vision range
    decay: 0.12, // per second when nothing's wrong
    noticeAt: 12, // m: civilian clothes only register within this
    questionAt: 4, // m: questioning range
    warnedMult: 1.5, // everyone's quicker once the prisoner is missing
    alertnessStep: 0.3, // each body found makes everyone this much quicker for the rest of the run (x1.3, x1.6, ...)
    alertnessMax: 3, // bodies found beyond this add nothing more
    roomMult: 0.5, // suspicion builds this much more slowly when you or the watcher are in a room
  },
  // the beat between suspicion and the alarm: a watcher at full suspicion stops you with "who are you?"
  challenge: {
    seconds: 4, // how long you have to get out of his sight (or off his mind) before the alarm
    fallback: 0.7, // his suspicion when you get away during the challenge
  },
  alert: { searchSeconds: 45 },
  // the end-of-run recap (over.recap): the cause chain in plain words
  recap: {
    reasons: {
      civilian: 'your clothes did not fit in', seen_through: 'he saw through your disguise', trespass: 'you were somewhere your outfit does not belong',
      questioned: 'a higher rank stopped you', carrying: 'you were carrying a body', sprint: 'you were running', gun: 'you had a gun drawn',
      knockout: 'you were seen tackling someone', eliminate: 'you were seen killing someone', take_outfit: 'you were seen undressing someone',
      poison: 'you were seen tampering with the food', free: 'you were seen freeing the prisoner', dress_comrade: 'you were seen undressing someone', comrade: 'your comrade was seen in prisoner rags', hide_body: 'you were seen hiding a body', sabotage: 'you were seen tampering with something',
      attacked: 'your tackle went wrong', struggle: 'your tackle went wrong', gunfire: 'you fired a shot', other: 'something looked wrong',
    },
    spotted: '{who} spotted you: {why}.', alarm: 'The alarm went up.', combat: 'Shooting started and the leadership ran for the truck.',
    body: '{who} found {body}.', ends: { truck_departed: 'The truck left with the leadership.', exfil: 'You slipped away over the wall.', player_killed: 'You were shot.' },
    maxLines: 8,
  },
  interact: { reach: 1.6, stashReach: 3.0, dragBehind: 1.2, doorReach: 2.2, behindDeg: 100 }, // m, and how far behind someone counts as behind
  // what the player can do (tonight's MVP: tackle, change clothes, move and hide bodies, free the prisoner, doors).
  // Items, poison, distractions and guns already work in the sim: add their action types here as their art lands
  // (pick_up, equip, use_item, take_gun, shoot, eliminate).
  actions: ['knockout', 'take_outfit', 'drag', 'drop', 'hide_body', 'free', 'dress_comrade', 'enter', 'exit', 'exfil', 'vault'],
  // over a wall that is low enough to climb (the terrace wall, 1.5 m: the engine's baked 1.4 m climb, 3D_engine moves.js wallMove):
  // within `reach` m of it, the far side must be open ground `landing` m past its face; the climb clip is `actionSeconds.vault` s
  vault: { reach: 1.4, landing: 0.7, wallHeight: 1.5 },
  // seconds the player is locked into an action (the renderer plays its animation over this); anyone who sees an
  // illegal one while it plays raises the alarm
  actionSeconds: { knockout: 1.1, eliminate: 1.3, take_outfit: 1.5, hide_body: 1.0, poison: 1.0, free: 1.5, dress_comrade: 1.5, vault: 2.2, sabotage: 2.4, struggle: 0 }, // struggle: a tackle he sees coming (0: the alarm goes up at once)
  struggle: { apart: 0.8, reel: 0.9 }, // m between you while you wrestle, and how far he throws you back (3D_engine takedown_broken)
  combat: { gunRange: 30, accuracy: 0.35, fireEvery: 1.3, hearShot: 70, playerHp: 4 },
  distraction: { radius: 15, pulls: 2, seconds: 12 },
  prompts: { slipAway: 'The general is down. Slip away over the wall before they find him.' }, // state.prompt: what to do next
  // flow: consecutive clean actions, each within `window` s of the last, while nobody can see you. Seen or idle resets it.
  flow: { window: 4, actions: ['knockout', 'eliminate', 'take_outfit', 'dress_comrade', 'hide_body', 'drag', 'free', 'pick_up', 'use_item'], instant: ['drag', 'pick_up'] }, // s; what counts; which of those have no timer
  focus: { suspicious: 0.5, targetRange: 20 }, // state.focus: a watcher at this suspicion counts; a target within this many metres counts
  evac: { boardSeconds: 90 }, // s the truck waits once the leadership is aboard (after they have run to it)
  // where you enter and leave (and where the freed comrade walks to): a spot inside the perimeter wall about equidistant by
  // walking route from the jail and the truck stop (src/sim/perimeter.js)
  perimeter: { startOnStreetM: 30, lowWall: 0, inside: 1.5, step: 2, tolerance: 3, gateClear: 8, fromJail: 'holding_cell', fromTruck: 'convoy_stop' }, // m (lowWall: the exit moves to the wall's low stretch when that is within this of the even spot, 0 never; startOnStreetM: the hero starts on the nearest street cell within this of the entry; inside the wall, between candidates, "equal" within, kept clear of the gate)
  // the freed comrade. follow false: he walks to exitTo by himself. true (PLAY): he runs with you (comrade.js) `gap` m behind, on a trail
  // of your steps `crumb` m apart, faster when more than `hurry` m behind; within `leaveWithin` m of the exit he goes over the wall
  freedPrisoner: { exitTo: 'entry', follow: false, gap: 1.4, gapInside: 1.1, crumb: 0.4, hurry: 2.5, leaveWithin: 10, doorSeconds: 0.7, lineSeconds: 3,
    climb: { seconds: 2.2, drop: 0.7, height: 2.2, face: 0.32 }, // the engine's 2.2 m climb (moves.js), then the drop; m from the wall's face
    lines: { freed: 'You came! Lead on, I can run.', wall: 'There! I can make that wall.' } },
  score: {
    take_general: 5000, free_prisoner: 3000, take_pompa: 1500, take_ruffo: 1500,
    nonTargetKilled: -1000, nonTargetKnockedOut: -250, alarm: -200, bodyFound: -500, shotFired: -150, accident: 500,
  },
  // --- 0.0.07 (J's picks, 2026-12-22). Each is off or neutral here and switched on by PLAY below, the settings the game runs on.
  // guns: officers carry pistols, privates rifles. `fire` is a shot along a ray (tap to shoot); a gun taken off a body has `rounds`
  guns: {
    rifle: { label: 'Rifle', hold: 'long', rounds: 5, range: 70, cooldown: 1.1, noise: 90 }, pistol: { label: 'Pistol', hold: 'hand', rounds: 7, range: 40, cooldown: 0.45, noise: 75 },
    sidearm: { general: 'pistol', colonel: 'pistol' }, // officers who carry one but run rather than fight
    fromAbove: 9, // m: from the balcony a building stops a shot up to this height (from the street 3.2 m is enough)
    coveredNoise: 9, // m a shot carries while something louder is going on (fireworks, the cannon salute)
    legs: 'down', // a leg shot puts him down alive; body and head kill
  },
  aimSeconds: 0, // s an armed guard takes to bring his gun up before his first shot
  pursue: false, // armed guards run to where you were last seen
  regen: { after: 0, every: 0 }, // s unseen before a heart comes back, s per heart (0: never)
  house: { on: false, lead: 0.4 }, // the general's house as one place you walk round, stairs and all (house_run.js); off: rooms joined by passages. lead: game minutes someone upstairs sets off early for something out in the town
  joined: [], // sim rooms that are one room to stand in (the jail's office and its cell)
  hide: { on: false, reach: 2.4, checkChance: 0.35, freshSeconds: 20, pullSeconds: 1.6 }, // hiding yourself: m to a hiding place; how likely a searcher who gets there finds you while the trail is fresh
  noise: { on: false, stepScale: 1, every: 0.5, sprint: 9, jog: 4, thud: 6, look: 4, notice: 0.35 }, // m each sound carries; s someone looks round where he heard it; how loud (0..1) before he goes to look. stepScale: footsteps only, how much of that distance they carry (DIFFICULTY)
  staged: { on: false, standOff: 2.2, toLockdown: 5, searchers: 4, lookSeconds: 3, wakeSeconds: 6, sweepAfter: 6, sweepEvery: 25 }, // alarm -> hunting (guards converge) -> lockdown (shots, the leadership runs) after this many seconds of being seen; a found man is woken. standOff: m from you that a guard who has caught up stops
  talk: { on: false, reach: 11, lineSeconds: 3.4 }, // overheard talk: m, s per line
  path: { every: 2 }, // s between the marks of your path (the end report)
  debug: { invisiblePlayer: false }, // tests and dev: nobody can see the player
  ratings: [
    { min: 9000, label: 'Phantom' }, { min: 6000, label: 'Professional' }, { min: 3000, label: 'Hired gun' },
    { min: 0, label: 'Tourist' }, { min: -Infinity, label: 'Disaster' },
  ],
};

/**
 * The settings the game runs on, over SIM (main.js: createSim({ config: PLAY })). SIM alone is the base rule set the older
 * tests pin; tests/play_*.test.mjs run on PLAY.
 */
export const PLAY = {
  actions: [...SIM.actions, 'take_gun', 'fire', 'holster', 'draw', 'hide_self', 'come_out', 'sabotage', 'pass'],
  rooms: { roomReach: 1.7, exitReach: 2 }, // exitReach: m from the street door that you can step out (unset: from anywhere in the room)
  joined: [['holding_cell', 'jail_office']],
  aimSeconds: 0.9, pursue: true, regen: { after: 9, every: 5 },
  hide: { on: true }, noise: { on: true }, staged: { on: true }, talk: { on: true },
  perimeter: { lowWall: 9 }, // the even spot is a dead strip behind a building, 7 m from the only place low enough to climb
  actionSeconds: { struggle: 1.8 }, freedPrisoner: { follow: true },
  combat: { accuracy: 0.42 }, // before distance and your speed take their share (3D_engine shooter.js hitChance)
};

/**
 * How hard it is: settings over SIM and PLAY, by level. One level so far. Footsteps carry half as far as PLAY's own figures
 * (J, 2026-12-22): sprint 4.5 m, jog 2 m, the same number the ring on the ground is drawn from.
 */
export const DIFFICULTY = {
  normal: { noise: { stepScale: 0.5 } },
};
/** The town as the page has it: the general's house is one house (src/town/house.js). */
export const TOWN_NOW = { house: { on: true } };
/** The settings the page runs on: PLAY at a difficulty, in the town as it is now. */
export const gameConfig = (level = 'normal') => mergeConfig(mergeConfig(PLAY, DIFFICULTY[level]), TOWN_NOW);

export function mergeConfig(base, over) {
  if (!over) return base;
  const out = Array.isArray(base) ? [...base] : { ...base };
  for (const [k, v] of Object.entries(over)) {
    out[k] = v && typeof v === 'object' && !Array.isArray(v) && base[k] && typeof base[k] === 'object' ? mergeConfig(base[k], v) : v;
  }
  return out;
}

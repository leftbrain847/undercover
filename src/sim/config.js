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
      poison: 'you were seen tampering with the food', free: 'you were seen freeing the prisoner', dress_comrade: 'you were seen undressing someone', comrade: 'your comrade was seen in prisoner rags', hide_body: 'you were seen hiding a body',
      attacked: 'your tackle went wrong', gunfire: 'you fired a shot', other: 'something looked wrong',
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
  actionSeconds: { knockout: 1.1, eliminate: 1.3, take_outfit: 1.5, hide_body: 1.0, poison: 1.0, free: 1.5, dress_comrade: 1.5, vault: 2.2 },
  combat: { gunRange: 30, accuracy: 0.35, fireEvery: 1.3, hearShot: 70, playerHp: 4 },
  distraction: { radius: 15, pulls: 2, seconds: 12 },
  prompts: { slipAway: 'The general is down. Slip away over the wall before they find him.' }, // state.prompt: what to do next
  // flow: consecutive clean actions, each within `window` s of the last, while nobody can see you. Seen or idle resets it.
  flow: { window: 4, actions: ['knockout', 'eliminate', 'take_outfit', 'dress_comrade', 'hide_body', 'drag', 'free', 'pick_up', 'use_item'], instant: ['drag', 'pick_up'] }, // s; what counts; which of those have no timer
  focus: { suspicious: 0.5, targetRange: 20 }, // state.focus: a watcher at this suspicion counts; a target within this many metres counts
  evac: { boardSeconds: 90 }, // s the truck waits once the leadership is aboard (after they have run to it)
  // where you enter and leave (and where the freed comrade walks to): a spot inside the perimeter wall about equidistant by
  // walking route from the jail and the truck stop (src/sim/perimeter.js)
  perimeter: { startOnStreetM: 30, inside: 1.5, step: 2, tolerance: 3, gateClear: 8, fromJail: 'holding_cell', fromTruck: 'convoy_stop' }, // m (startOnStreetM: the hero starts on the nearest street cell within this of the entry; inside the wall, between candidates, "equal" within, kept clear of the gate)
  freedPrisoner: { exitTo: 'entry' },
  score: {
    take_general: 5000, free_prisoner: 3000, take_pompa: 1500, take_ruffo: 1500,
    nonTargetKilled: -1000, nonTargetKnockedOut: -250, alarm: -200, bodyFound: -500, shotFired: -150, accident: 500,
  },
  debug: { invisiblePlayer: false }, // tests and dev: nobody can see the player
  ratings: [
    { min: 9000, label: 'Phantom' }, { min: 6000, label: 'Professional' }, { min: 3000, label: 'Hired gun' },
    { min: 0, label: 'Tourist' }, { min: -Infinity, label: 'Disaster' },
  ],
};

export function mergeConfig(base, over) {
  if (!over) return base;
  const out = Array.isArray(base) ? [...base] : { ...base };
  for (const [k, v] of Object.entries(over)) {
    out[k] = v && typeof v === 'object' && !Array.isArray(v) && base[k] && typeof base[k] === 'object' ? mergeConfig(base[k], v) : v;
  }
  return out;
}

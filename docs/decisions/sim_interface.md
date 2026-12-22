# Sim interface (src/sim/)

The game passes `config: PLAY`; what that adds is in [play_rules.md](play_rules.md).

The chat session owns `src/town/`, `src/sim/` and `data/`. The 3D renderer owns everything else and never writes game rules: it calls the sim.

```js
import { createSim } from './src/sim/index.js';
const sim = createSim({ seed: 1 });   // optional: config (deep-merged into src/sim/config.js SIM)
const state = sim.tick(dtSeconds);    // advance; returns the state below (log lines are drained each tick)
sim.act({ type: 'move', dx, dz });    // stick input, world axes, |d| <= 1; held until changed
sim.nearby();                         // [{ type, targetId?, itemId?, stashId?, room?, label, disabled? }] for the context button
sim.act(oneOfNearby);                 // pass an entry from nearby() back to act() as-is
sim.act({ type: 'equip', itemId });   // pick which held item is in hand
```

State: `clockMin` (0 to 20), `alertness` (bodies found so far, 0 to 3: everyone notices faster), `alert` (`calm` / `suspicious` / `search` / `combat`), `warned`, `log[]` ({min, text}), `objectives[]` ({id, label, primary, status: open/done/failed}), `stats`, `over` (null, or {reason: truck_departed / exfil / player_killed, minute, objectives, score: {total, parts, rating, clean}}).

- `people[]`: id, name, role (target, bodyguard, prisoner, escort, executioner, jailer, clerk, staff, guard), rank, outfit, x, z (metres, town_plan frame), heading (radians, 0 = +z), room (null outdoors), anim (idle, walk, march, run, sit, smoke, work, serve, aim, seized, down), seized, alive, conscious, hidden, boarded, escaped, suspicion (0 to 1), weapon.
- `player`: x, z, heading, room, outfit, hp, item (held), items, carrying, dead, busy.
- `items[]`: loose items: id, kind (poison, melee, distraction, key, gun), label, x, z, room.

Timed actions: knockout, eliminate, take_outfit, hide_body, poison (use_item) and free lock the player for `SIM.actionSeconds[type]` (about 1 to 1.5 s). While one plays, `player.busy` is `{ type, targetId, progress 0..1, seconds }`, the stick and `nearby()` do nothing, and the victim of a knockout or eliminate has `seized: true` and `anim: 'seized'` (standing, held) until it finishes and drops to `down`. Play the animation over `seconds`, aligned on `targetId`. Anyone who sees an illegal one while it plays raises the alarm, so a slow takedown in a busy room is a real risk.

Rooms are zones, not geometry yet: someone in a room stands at the building's door (x, z) with `room` set. Draw them in that building's interior. Everyone in one room sees everyone else in it.

Action types from `nearby()`: knockout, eliminate, take_outfit, take_gun, drag, drop, hide_body, pick_up, use_item (poison or throw), shoot, free, enter, exit, exfil.

Debug and tests: `sim.teleport(locationKey | {x, z, room})`, `sim.debug({ outfit, items, invisible })`.

`over.recap` (end of run): an array of `{ min, kind, text }`, kinds `spotted` (the first person to raise the alarm and why), `alarm`, `body` (each body found), `combat`, then one `end` line (truck left, slipped away, shot). At most `SIM.recap.maxLines`; all wording is in `SIM.recap`.

Challenge beat: when a watcher's `suspicion` reaches 1 he stops, faces you and says "You there, who are you?". `people[].challenge` is then `{ progress 0..1, seconds }` (else null). If he still sees the problem after `SIM.challenge.seconds` the alarm goes up; if you get out of his sight first the challenge is dropped and his suspicion falls to `SIM.challenge.fallback`. Visible takedowns still alarm at once. Suspicion builds `SIM.suspicion.roomMult` times as fast when you or the watcher are in a room.

`evac`: null until combat starts, then `{ boarded, leavesIn }`. The leadership runs to the truck; once all of them are aboard the truck waits `SIM.evac.boardSeconds` (90 s) and then leaves (`over.reason` `truck_departed`). `leavesIn` is seconds left, null while they are still running. Anyone still in the open is shot at meanwhile.

`over.result`: `complete` once the general is down (however the run ends), `killed` if you died, else `truck_left`. `state.prompt`: a string telling you what to do next (`SIM.prompts.slipAway` once the general is down and the run isn't over), else null.

Entry and exit: `state.entry` is `{ x, z }`, a spot just inside the perimeter wall chosen from the walk grid so it is about equidistant by walking route from the jail and the truck stop (`src/sim/perimeter.js`, `SIM.perimeter`). You start there, the freed comrade walks there on his own and leaves, and `exfil` is offered within `SIM.interact.doorReach` of it. Location key `'entry'` works in `teleport()` and in `data/day.json` (`player.start`, `player.exfil`). (The old spot `player_start` is still the plaza spot in `data/town.json`.)

Dress comrade: `{ type: 'dress_comrade', targetId: bodyId }` appears first in `nearby()` (so ◀ offers it before `take_outfit`) when your freed comrade (`people[].freed`, not yet escaped) and a downed body in a non-underwear outfit different from his are both in reach. A timed action (`SIM.actionSeconds.dress_comrade`, illegal if seen): he stands still, takes the body's outfit, the body is left in `underwear`. The freed comrade is watched like the player: in prisoner rags anyone who sees him within `suspicion.noticeAt` builds suspicion (alarm reason `comrade`); in a disguise the usual rank and chain rules apply.

Gaits: the stick's push (`|d|`, 0 to 1) picks the player's gait from `SIM.gaits`: under `SIM.stick.deadzone` you stand still (`player.gait` null), up to 0.25 crouch (0.7 m/s, half the walk; watchers notice you from `SIM.crouch.noticeMult` = 0.6x as far), up to 0.45 walk (1.4 m/s), up to 0.8 jog (3.2 m/s), beyond that sprint (5.5 m/s). `player.gait` is `crouch` / `walk` / `jog` / `sprint` / null; the renderer picks the run cycle from it. Dragging a body is always `walk`, capped at `SIM.speed.playerCarrying`. A watcher who sees you sprinting gains `SIM.suspicion.sprinting` per second (recap reason `sprint`).

Flow: `state.flow` is `{ count, left, window, best }`. `count` is the number of consecutive clean actions (`SIM.flow.actions`: tackle, take outfit, dress comrade, hide, drag, free, ...) finished while nobody could see you, each within `SIM.flow.window` (4 s) of the last. `left` is seconds until it lapses. It resets to 0 when anyone can see you (line of sight, not only suspicion) or when you go idle past the window; `best` keeps the run's peak. The renderer maps `count` to the subtle feedback (warmer arm, rising sound); there is no multiplier in the sim.

Focus: `state.focus` is the look-at point, `{ kind, id, x, z }` or null (follow the street). First match wins: `gun` (an armed person aiming at you in combat, nearest), `watcher` (an active person with suspicion at or above `SIM.focus.suspicious`, 0.5, the most suspicious), `target` (a living target in your room or outdoors zone within `SIM.focus.targetRange`, 20 m, the nearest), `stash` (while carrying a body, the nearest stash with room), else null. `id` is the person or stash id.

Input log and rewind: every `act`, `teleport` and `debug` call is logged as `{ t, kind: 'act' | 'teleport' | 'debug', arg }` with `t` in sim seconds (`sim.inputs`, read-only; a stick held at the same value is logged once, when it changes). `sim.time` is the sim seconds so far. `sim.rewind(t)` rebuilds the run from the seed, replays every logged input up to `t` (inclusive) and returns the state; the log is cut at `t` and the run carries on from there (the old future is discarded, so rewinding only goes back). Past the present it clamps; `rewind(0)` is a fresh run; a finished run comes back to life. The replay is exact when the original ticks used the same step cadence (up to float rounding otherwise), and takes about 80 ms for 10 minutes. Speed is `sim.config.timeScale` (game seconds per real second: 1, 2 or 4); it is not logged and a rewind keeps it. `sim.config`, `sim.town` and `sim` itself keep their identity across a rewind; re-read `sim.state` afterwards.

## Tonight's MVP rules (J, 2026-12-20)

- The player can only tackle (`knockout`, labelled "Tackle"), take an outfit, drag and hide bodies, free the prisoner, and use doors (`SIM.actions`). Items, poison, distractions and guns are built and tested in the sim but switched off until their art lands: add their action types to `SIM.actions`.
- Ranks by chain (data/outfits.json): military general (off-white, sash) > colonel (dark blue) > sergeant (tan) > private (green); kitchen chef > line cook; dining server > bus boy. Within a chain, anyone of higher rank stops and questions you up close. Chains don't question each other; rooms your outfit doesn't belong in are trespass.
- Targets are taken down by tackling: an objective is done when its target is down.
- A body found raises alertness (search, plus everyone notices faster for the rest of the run). It never ends the run.
- Silent Assassin: the general down, never spotted, no body found, no shots, nobody killed. Tackling bystanders for their clothes only costs points.
- Outfit keys: hero, prisoner, underwear, private, sergeant, colonel, general, line_cook, chef, bus_boy, server. Each has a `look` line describing what to draw.

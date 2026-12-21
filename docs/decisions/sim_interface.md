# Sim interface (src/sim/)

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

State: `clockMin` (0 to 20), `alert` (`calm` / `suspicious` / `search` / `combat`), `warned`, `log[]` ({min, text}), `objectives[]` ({id, label, primary, status: open/done/failed}), `stats`, `over` (null, or {reason: truck_departed / exfil / player_killed, minute, objectives, score: {total, parts, rating, clean}}).

- `people[]`: id, name, role (target, bodyguard, prisoner, escort, executioner, jailer, clerk, staff, guard), rank, outfit, x, z (metres, town_plan frame), heading (radians, 0 = +z), room (null outdoors), anim (idle, walk, march, run, sit, smoke, work, serve, aim, seized, down), seized, alive, conscious, hidden, boarded, escaped, suspicion (0 to 1), weapon.
- `player`: x, z, heading, room, outfit, hp, item (held), items, carrying, dead, busy.
- `items[]`: loose items: id, kind (poison, melee, distraction, key, gun), label, x, z, room.

Timed actions: knockout, eliminate, take_outfit, hide_body, poison (use_item) and free lock the player for `SIM.actionSeconds[type]` (about 1 to 1.5 s). While one plays, `player.busy` is `{ type, targetId, progress 0..1, seconds }`, the stick and `nearby()` do nothing, and the victim of a knockout or eliminate has `seized: true` and `anim: 'seized'` (standing, held) until it finishes and drops to `down`. Play the animation over `seconds`, aligned on `targetId`. Anyone who sees an illegal one while it plays raises the alarm, so a slow takedown in a busy room is a real risk.

Rooms are zones, not geometry yet: someone in a room stands at the building's door (x, z) with `room` set. Draw them in that building's interior. Everyone in one room sees everyone else in it.

Action types from `nearby()`: knockout, eliminate, take_outfit, take_gun, drag, drop, hide_body, pick_up, use_item (poison or throw), shoot, free, enter, exit, exfil.

Debug and tests: `sim.teleport(locationKey | {x, z, room})`, `sim.debug({ outfit, items, invisible })`.

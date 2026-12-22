# What is drawn round the action (2026-12-22)

`src/render/stage.js` draws from the sim's state and never decides a rule. Every piece is 3D_engine's (docs/CATALOG.md there):

- **Light:** `day_light.js` takes the run from late afternoon to night. All lamps share four lights (`light_pool.js`): the number of lights in the scene must
  never change during play, because three.js then recompiles every material and a phone freezes for a moment.
- **Buildings:** each room stands at its building's own door (`rooms.js placeAt`), so there is no cut to somewhere else. The building fades up and away
  (`roof_lift.js`). Rooms are bigger than some buildings' plots; that is fine because the building is gone while you are inside.
- **Indoor camera:** behind you, under the ceiling. When it is past a wall, two clipping planes on the rooms' materials cut that wall away (`rooms.js view`).
  Always two planes, parked far off when unused, for the same recompile reason.
- **Stealth readouts:** sight cones (outdoors, the nearest six), markers that fill, noise rings, bubbles.
- **The courtyard:** `courtyard.js` says where the garrison's posters, drapes, lanterns, firing wall and cannon go; the solid ones are objects in
  `data/town.json`, so people walk round them.
- **First person:** the hero's own body with its head shrunk away, so the arms on the gun are his. The eye sits 13 cm right of the middle, over the sights.
- **Sound:** `bang.js` makes shots, the cannon and the crash in code, after the first touch.
- People who share a spot in the sim are drawn apart (`view_state.js spreadOut`); two bodies in one place flickered.

## Personal space (J, 2026-12-22)

Nobody walks or stands inside anybody (`src/render/personal_space.js`). Only the drawing moves: people step aside for each other and for you, then drift back to their own line, so the sim's routes and timing are untouched. Your stick slides you round people as drawn. The comrade never blocks you, and leaning on someone for 0.8 s lets you past, so nobody can shut you in. 3D_engine's `nav.js` avoidance only steers its own agents; these people follow the sim's routes, so it doesn't fit.

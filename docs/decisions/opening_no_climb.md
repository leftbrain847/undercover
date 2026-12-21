# The opening has no climb (J, 2026-12-21; default taken by the builder, J can overrule)

J's UAT: right out of the gate the engine's wall-climb clip clipped through the 2.2 m low stretch at the entry, then dropped the hero on a narrow park strip beside ground he could not walk on.

Decision: the opening has no climb. The hero starts standing inside the wall at the entry spot (`state.entry`), on walkable ground, facing into town, with a short fade-in (`INTRO.seconds`, 0.8 s, `src/render/intro.js`). Camera and pad behaviour from #88 and #89 are kept: the pad shows from load, the camera starts on the normal start view.

Kept: the climb move for gameplay elsewhere (the sim's entry climb, the engine's `wallClimb`). Only the opening changed.

Follow-up for the engine (questions_for_j.md): the climb clip does not match a low stretch of wall; fix the clip or the baked heights before any opening climbs again.

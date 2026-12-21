# Questions for J (0.0.06)

Sessions add questions here with their recommendation, take the recommended default, and keep going.

## From 3D World 0.0.06 (3D_engine lanes E0, E1)
- **Street assets as their own kit?** world_builder's Poly Haven props, surfaces and sky are ~16 MB. I put them in a new opt-in kit `kits/street_1924` instead of `kits/1924`, so undercover (which vendors 1924) doesn't grow unless it asks: `--kits=1924,street_1924`. Recommendation and default taken: separate kit. Say if you'd rather have one 1924 kit.
- **football_game's next re-vendor:** it has no `3d_engine.kits` list in package.json, so vendoring copies every kit, now including the 16 MB street kit. Recommendation: add `"3d_engine": { "kits": ["football"] }` to football_game's package.json before its next re-vendor (I didn't touch football_game tonight).

## From 3D Controls 0.0.06 (3D_engine lane E3)
- **Two flaky checks in 3D_engine CI are blocking merges (all lanes).** Same commit, one run green, one red, and nothing in the failing area changed:
  - `tests/no_alloc.mjs` retained-heap check: updateBoomerangSpin grew 777 KB on #139's first run (2026-12-21 07:14 UTC); updateMotes grew 410 KB on main at 04:20 UTC. Locally the same loop retains under 15 KB (9 runs).
  - `tests/skin_age.test.mjs` aging solve budget (450 ms): 453 ms on #139's second run; 481 ms on main at 04:29 UTC. Warm is about 210–270 ms; shared CI runners are slower.
  - Each PR gets two CI runs (push and pull_request), so a flake on either turns it red.
  - I'm not re-running, loosening or skipping them: that needs your OK. **Recommendation:** OK a high-risk PR that (a) takes the retained-heap reading as the lowest of 3 runs (a real leak grows every run, a one-off GC/JIT bump doesn't), and (b) makes the aging solve faster, or measures it as the best of 3. **Default taken:** checks left alone; a PR with a red run waits for you.
  - Update 02:45: a third flake (updateFlames +747 KB) hit #146 (auto camera v2).
  - Correction 03:05: my first fix (#150 v1: keep the smaller of two runs) **failed its independent review**. It let a real leak through: a cache keyed on frame time grew 17 MB, read 28 KB, and passed. I also said the bumps were V8 compiling code mid-run. The review measured that and it's 40–70 times too small, so that explanation was wrong. #150 is now diagnosis only: a failing retained-heap check names the heap space that grew, and pass/fail is unchanged. **Recommendation:** OK #150 (still high risk, held for you); after the next CI failure, measure only the data spaces if the growth turns out to be in code space. **Default taken:** nothing merged; checks unchanged.

## From Undercover 0.0.06 (lane U)
- **Riflemen now kill you while the truck boards (#4).** With ~90 s of boarding, a player who stands in the open after the alarm is shot dead (default accuracy 0.35) before the truck leaves. Two existing tests that ran to "truck departed" now set `combat.accuracy: 0` and run to minute 7 so they still test the evacuation, not marksmanship; their assertions are unchanged (PRs #35, #37 disclosed this). **Recommendation and default:** keep it; dying in the open during an evacuation is fair. Say if the truck should leave sooner instead.
- **You now start at the entry on the east wall (#14),** not the plaza: the wall edge about equidistant by walking route (~64 m) from the jail and the truck stop. Tests that needed the plaza teleport there first. Default kept.
- **Sim defaults taken** (all in SIM config, overrule any): challenge 4 s, room suspicion x0.5, escaping a challenge leaves suspicion at 0.7; recap names only the first spotter, max 8 lines; a downed VIP doesn't hold the truck; flow window 4 s and "unseen" means no line of sight; stick push up to 0.45 walk, 0.8 jog, above that sprint; dragging is always a walk; rewind only goes back (the future is discarded).
- **HUD defaults taken:** log shows up to 3 lines, max 60% of screen width; minimap is a 64 px circle, 90 m across, far marks pinned to the rim; flow tone rises 2 semitones a step up to 6, warmth capped at 45%; camera sliders show the whole range (`sliderFraction: 1`; the engine's default shows a third).

## Crouch is a light stick push (U3, moves PR)
Queue says crouch is half speed with 0.6x notice range but the pad has no crouch button and no new forced double-presses. Default taken: the lightest stick push (just past the dead zone up to 0.25) crouch-walks at 0.7 m/s; the walk band is 0.25 to 0.45. Overrule by changing `SIM.gaits` (or tell me to add a toggle). Not done: vault points (the town has no low walls: tell me where they go, or they come with the engine's solid objects/town plan) and the wall climb (the engine has no climb clip yet).

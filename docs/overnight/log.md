# Overnight log (0.0.06)

One line per merge: time ET, repo #PR, what, test link. Each session ends with a Summary.
- 02:19 3D_engine #141 (lane E2 #17): locomotion for anyone, `withLocomotion` (stand, walk, jog, run, sprint, move by speed, backpedal); shoulders settled (were 4.4–6.3 cm hunched, now within 1.5 cm of the stand); planted knees keep 8° (`MOTION.plant.minKnee`, all games; were locking straight at 1.7°). Test: tests/locomotion.test.mjs.
- 02:27 3D_engine #145 (lane E2 #17): fatigues tee fits like the casual t-shirt (shoulder 1.7 cm off the skin, was 2.3; casual 1.6) and tapers into the belt over 20 cm (no ridge). Test: tests/tee_fit.test.mjs.
- 02:34 3D_engine #149 (lane E2 #16): street moves `withMoves`: vault, crouch, crouch_walk, slide_cover, drag_back, hit reactions (`hitReaction`); the takedown `drag` now steps backwards. Test: tests/moves.test.mjs.
- 02:38 3D_engine #152 (lane E2 #13): crowd skin, `crowdSkin(seed)` → one shared tan range, seed only, worn as `makeFigure({ skinTint })`; `crowdFace(seed)`. Test: tests/crowd_skin.test.mjs.
- 02:42 3D_engine #154 (lane E2 #16): wall climb, keyed and baked per height (1.4/1.8/2.2/2.6 m); `wallMove(h)`, `wallClimb(h)` (action, then move the root forward/up). Test: tests/moves.test.mjs.

### Summary: 3D People 0.0.06 (3D_engine lane E2), done 02:50
All four E2 items merged on green CI, each with its CATALOG.md entry in the same PR: #141 locomotion (shoulders down, soft knees), #145 tee fit, #149 street moves (vault, crouch, crouch-walk, slide into cover, drag-back, hit reactions), #152 crowd skin, #154 wall climb. Not done: the short-sleeve bulge at the shoulder while running (all shirts; one attempt reverted, see questions_for_j.md). Undercover has already re-vendored the moves and tee fit (#59) and adopted the crowd skin (#65); locomotion and the climb arrive with its next re-vendor (U3).

- 02:13 3D_engine #138 (lane E0): docs/CATALOG.md ("I need X → use Y", every capability, who uses it, limits, what's missing) and docs/START_A_GAME.md; README top and CLAUDE.md point at them; tests/docs.test.mjs fails if an exported module lacks a catalog entry or a snippet calls a name the engine doesn't export.
- 02:06 undercover #31 (U1 #2): sim over.recap, the cause chain (spotter and why, alarm, bodies, combat, end), capped at 8 lines; tests/sim_recap.test.mjs
- 02:08 undercover #33 (U1 #3): challenge beat, 4 s "You there, who are you?" stage before the alarm; suspicion x0.5 in rooms
- 02:09 undercover #34 (U2 #1): log lines wrap, stay 4 s, up to 3 lines above the pad
- 02:09 undercover #35 (U1 #4): evacuation waits 90 s of boarding (SIM.evac.boardSeconds) after the leadership reaches the truck; state.evac
- 02:10 undercover #36 (U2 #5): end-screen score lines use objective names ("Took down Colonel Ruffo")
- 02:11 undercover #37 (U1 #8): over.result (complete / killed / truck_left) and state.prompt to slip away once the general is down
- 02:13 undercover #38 (U2 #8): end title from over.result, slip-away prompt pill
- 02:14 undercover #39 (U2 #2): recap on the end screen
- 02:16 undercover #41 (U2 #9): minimap turns with the camera, hero arrow centred, N marker on the rim
- 02:17 undercover #42 (U1 #14): dress comrade, comrade can be seen (rags vs disguise), entry/exit on the east wall about 64 m walk from both jail and truck stop (state.entry)
- 02:19 undercover #44 (U2 #11): 1x/2x/4x in the pause sheet; rewind controls only with ?uat=1
- 02:19 undercover #45 (U1 #19): walk 1.4 / jog 3.2 / sprint 5.5 m/s by stick push, sprinting in view adds 0.12/s suspicion
- 02:20 undercover #46 (U1 #22): state.flow { count, left, window, best }, 4 s window, unseen = no line of sight
- 02:22 undercover #47 (U1 #10): state.focus by priority (gun, watcher, target within 20 m, stash, null)
- 02:22 undercover #48 (U2 #22): flow feedback, lit arm warms and a soft tone rises with state.flow.count
- 02:24 undercover #50 (U1 #11): input log and sim.rewind(t), replays from the seed (10 min in ~80 ms)
- 02:24 undercover #51 (U2 #20): camera ranges in config (zoom 0.5-2.5x, height -1.5 to +12 m, player 20-80%, default 33%)
- 02:25 3D_engine #142 (lane E3 #20): camera views take fixed per-game ranges (`cameraViewsConfig({ ranges })`, `adjustRanges`); Undercover's 0.5–2.5x / −1.5..12 m / 20–80% are the sliders' whole travel, the same whichever camera starts. Test: tests/camera_ranges.test.mjs.

## Summary: 3D Controls 0.0.06 (lane E3), 03:05
- Merged: 3D_engine #142 (#20 fixed per-game camera ranges).
- Built, held (red only from flaky checks, not from their code): #139 flick pad (#18: arm words, side swap saved per device, camera slot above the pad, double-▼ hide test); #146 auto camera v2 (#10: streets from planTown, ease 0.45 s, back 2 s after a touch, pull-back with speed, 90° crossroad snap on a quick swipe, focus blend).
- Built, green, stacked on #139: #143 pad drawing; #148 player-placed controls (football_game's own cases pass against it, so football keeps working when it switches).
- Blocked on J: two flaky 3D_engine CI checks (no_alloc retained heap, skin_age aging solve). #150 (diagnosis only) is held for J's OK. Details in questions_for_j.md.
- Every capability is in docs/CATALOG.md in its own PR. Undercover U3 (E3 adoption) waits on these merges.
- To resume: merge #139 → retarget #143 and #148 to main → merge #146, each on its own green CI.
- 02:22 3D_engine #140 (E1 #12): street kit `kits/street_1924` (opt-in): 14 Poly Haven CC0 props with measured footprints and a solid flag, 12 PBR surfaces, the sky; phone copies; credits. Test: tests/street_kit.test.mjs.
- 02:32 3D_engine #144 (E1 #12): 1924 car, truck and horse-cart meshes; the Quaternius horse with gait (idle/walk/trot), harness or saddle with a rider seat. Lab: tools/asset_lab.html?item=street_vehicles.
- 02:27 undercover #52 (U lane): living copy after U1/U2, independent review PASS (byte-for-byte rebuild match)
- 02:28 undercover #54 (U3): re-vendor 3D_engine 0.49.0 c4613c8 → 0.50.0 2f5c961 (kits 1924, football; street_1924 left out)
- 02:30 undercover #55 (U3, E3 #20): camera ranges through the engine's cameraViewsConfig ranges
- 02:32 undercover #56 (U3, E2 #17): engine locomotion, walk/jog/sprint blended by speed from player.gait
- 02:36 undercover #58 (U3): ◀ "Dress comrade" ahead of take outfit; exit marker at state.entry in 3D and on the minimap
- 02:38 undercover #59 (U3): re-vendor 69a5d41 (tee fit #145, street moves #149)
- 02:40 undercover #60 (U3, E2 #16): crouch-walk on the lightest stick band, 0.7 m/s, notice range x0.6
- 02:41 undercover #61 (U3): re-vendor c1f7448
- 02:44 undercover #65 (U3, #13): engine crowdSkin shared tan range per person by seed; unused skin textures dropped (-27 KB)
- 02:47 undercover #66 (U3): re-vendor 9749b0e; opening plays the engine climb over the retaining wall
- 02:48 undercover #67 (U3): questions (town spec vs engine boomtown.json)

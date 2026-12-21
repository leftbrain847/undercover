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
- 02:51 3D_engine #155 (E1 rooms): Undercover's five rooms as finished scenes at the game's sizes: a hiding place in each (wardrobe or folding screen, `hide_*` spot, Hide verb), the warden's office, clerk's desk and colours, kitchen shelves/sink/crates, candelabra, drinks trolley; the 10 x 7 dining room gets a table again. Lab: tools/asset_lab.html?item=finished_rooms.
- 02:57 3D_engine #153 (E1 #6, #7): `room.walk` (floor, door gap, walls, solid furniture as a walk grid; townFindPath/collideCircle work on it; interiorExit), `roomCameraFit` (every corner on screen, portrait or landscape; names the wall to cut) and `phoneRoomShape`. Lab: ?item=room_fit.
- 02:58 3D_engine #151 (E1 #15): town spec `objects` (props, parked vehicles), open-lot dressing placed by the plan, walk grid blocks every solid by its footprint, `blockSolids` at run time (town and room grids); trees built but off (#157).
- 02:59 3D_engine #156 (E1 reuse): lantern and ember flames, smoke, wine and soup spills, `kit1924.periodFurniture`; CATALOG "Reuse for 1924" notes every item on J's list. Lab: ?item=reuse_1924.
- 03:03 3D_engine #147 (E1 #12): occupied-town props: sandbag wall, checkpoint barrier, sentry box, flagpole, barbed wire (2 m wall-top runs); placeable as town objects. Lab: ?item=occupied_town.
- 03:40 3D_engine #157 (E1 #15): trees block the walk grid round their trunks (`TOWN_DRESS.solid.tree: true`); J OK'd the test-probe move (walled-off park test now probes (25.5, 1.5), off the trunk). High risk: independent review PASS WITH NITS, nits applied, rebased, green CI.

## Summary: 3D World 0.0.06 (3D_engine lanes E0, E1), 03:05
- **Done (merged, green CI):** E0 docs #138; E1 #12 street kit #140, vehicles and horses #144, occupied-town props #147; #15 solid objects #151; #6/#7 walkable, phone-framed interiors #153; finished rooms #155; reuse first #156. Every capability has its CATALOG.md entry.
- **#157 trees as walk-grid solids:** merged at 03:40 after J's OK (moves one probe point in tests/town_walk.test.mjs off the trunk); independent review passed it with nits, all applied. Nothing of E1 is held now.
- **CI flake (not fixed):** tests/no_alloc.mjs's retained-heap check fails at random on CI. #147 and #151 each had one red run from it; I didn't re-run them. Both then needed real rebases (conflicts after other merges), and both CI runs on the rebased commits passed, so they merged on fully green CI. The flake itself is still there: #150 (the E2/E3 session's diagnostic) waits on your OK.
- **For U3 (Undercover):** re-vendor with `--kits=1924,football` (add `street_1924` if Undercover wants the Poly Haven props, surfaces and sky, ~16 MB). The town's walk grid now blocks stalls, monument, fences and spec objects; rooms come with `room.walk` and a camera fit.
- **Not done in E1:** a seated-rider pose (the saddle has a seat anchor); lighting beyond the rooms' own fixtures (use the new lantern flames).
- **Queue file:** I can't tick items in queue.md (this session may only PR log.md and questions_for_j.md); the PR numbers above are the ticks.
- 03:33 3D_engine #150 (J's OK, review PASS WITH NITS): a failing no_alloc retained-heap check now names the heap space that grew (diagnosis only; retained reads ~5 KB higher, limit unchanged). Lane E3 watches CI for the next flake; #139, #143, #146, #148 wait.
- 03:09 undercover #71 (U3): re-vendor 3D_engine 48363c6 (rooms, walkable interiors, solid objects, occupied-town props)
- 03:13 undercover #72 (U3, E1 rooms): the engine's five finished rooms with phone framing replace the local interiors
- 03:19 undercover #73 (U3, E1 #12/#15): engine 1924 props, occupied-town pieces that block the walk grid; local props3d deleted
- 03:34 undercover #74 (J's UAT): the opening climbs the perimeter wall at state.entry (drawn hero never faster than 5.5 m/s, ends on the entry), pad/stick/camera button show from load; test tests/controls.test.mjs
- 03:54 undercover #77 (U3, #15): Undercover's town is an engine town spec (data/town_spec.json); sim and renderer on planTown and the walk grid; town_plan.js deleted
- 03:59 undercover #78 (U3): vault over the terrace wall (sim action, engine climb clip)
- 04:08 undercover #79 (U3, #7): walkable rooms: your spot on the engine interior walk grid
- 04:13 undercover #80 (U3): re-vendor 3D_engine c419507 (trees solid)
- 04:21 undercover #82 (perf): town.where/spot/placeSpot look named spots up once; the sim was scanning the walk grid 7,800 times per 600 ticks after #77: 10.5 ms/tick, now 0.05 (tests/town.test.mjs)

## Summary: Undercover 0.0.06, lane U (written 04:30 ET)
- **Done:** U1 (sim, 9 items: #31 to #50) and U2 (renderer, 8 items: #34 to #51); U3 adopted everything the engine merged: re-vendors #54, #59, #61, #66, #71, #80; camera ranges #55; locomotion #56; dress comrade + exit marker #58; crouch #60; skin range #65; wall climb #66; rooms #72; props and solid objects #73; the town as an engine town spec on planTown and the walk grid #77 (town_plan.js, local interiors and props3d deleted); vault #78; walkable rooms #79. J's UAT fix #74: the opening climbs the perimeter wall at state.entry (drawn hero never faster than 5.5 m/s, ends on the entry) and the pad, stick and camera button show from load. #82 fixed a real cost found in the final check: the sim went from 0.05 to 10.5 ms/tick after #77; now 0.05.
- **Living copy:** refreshed three times (#52, #68, and the final one #83 after an independent review). snapshots/ was never touched.
- **Tests:** 95 at the start, 188 now, all green; every merged PR had green CI.
- **Blocked (needs J):** E3 adoption: the engine pad with words, side swap and camera slot (E3 #18) and auto camera v2 fed by state.focus (E3 #10) are not merged in 3D_engine; PR #139 is held on two flaky engine CI checks (no_alloc retained heap, skin_age solve budget) that need J's OK. Not built until then.
- **Not done / limits:** sandbags can't be vaulted (the engine has no 0.6 to 1.4 m wall move); positional reach in rooms is off by default (about 60 test setups act on anyone in a room); the jeep and truck stay local low-poly (the engine's vehicle meshes are in the 16 MB street kit); no phone UAT tonight, every visual check was headless (SwiftShader), so fps numbers aren't phone numbers.
- **Read first:** docs/overnight/questions_for_j.md (climb spot, town-spec and walkable-room defaults, vault limits, the flaky engine checks, the unlocked debug hooks).
- **Page:** 5.0 MB (4.7 MB at the start; the growth is the engine's rooms, props and town spec).
- 10:47 3D_engine #139 (E3 #18): flick pad in the engine: game-supplied arms and arm words, left/right side swap saved per device, camera button slot above the pad, 4/8-way and out-and-back flicks, ▼ drag then ▼ again drop/hide. Rebased at J's 10:10 go; review PASS WITH NITS, nits fixed. Test: tests/flick_pad.test.mjs.
- 10:58 3D_engine #143 (E3 #18): pad and stick drawing (glass, arm words, lit arm). Test: tests/pad_draw.test.mjs.
- 11:15 3D_engine #148 (E3 #18): player-placed controls; football_game's own cases pass with its config (review: 20k-case parity). Test: tests/control_places.test.mjs.
- 12:22 U3 E3 re-vendor at 3D_engine b85e97d (#87): pad, pad drawing, control places, auto camera v2. 188 tests, page 5.0 MB.
- 12:26 U3 E3 pad (#88): engine flick pad with Undercover's arms and words (Climb on the right arm), left/right side swap in the pause sheet, camera button above the pad. Touches route once at touch-down with the engine's `controlAt` over pad, stick, camera and pause (`src/render/touch_route.js`); a touch that starts on a control stays with it, only off-control touches reach the camera. Test: tests/touch_routing.test.mjs (10). Decision: docs/decisions/touch_routing.md.
- 12:29 U3 E3 auto camera v2 (#89): the engine's street-following camera, fed by the hero's velocity and `state.focus`; manual turn holds it off. Test in tests/controls.test.mjs.
- 12:35 Final living copy of E3 (#90, `--live --public`). Lane U is complete.
- 13:05 R P0-C (#96): no opening climb; a short fade-in. Decision: docs/decisions/opening_no_climb.md.
- 13:10 R chimney smoke and jail dust (#93), wall lanterns (#94), plaza fountain (#95): render-only, config in src/render/town_fx.js.
- 13:20 R P0-A pad owns its corner zone (#97, tests/touch_routing.test.mjs); P0-B walkable ground fill (#98, scripts/fill_ground.mjs, shim until 3D_engine #162); P0-F steady chase camera, auto v2 behind a switch (#99).
- 13:40 R P0-D people stand on the ground height (#100, engine #163); P0-G camera behind the hero, a start on the street, headless UAT (#101, scripts/uat_start_check.mjs).
- 14:00 R street kit vendored (#102) and textures on ground and buildings (#103, engine #164). Page 6.3 MB.
- 14:20 R washing lines and bunting (#104), stepping-stone garden path (#105), townsfolk in casual clothes (#106), startled face (#107).
- 14:50 R street kit in the town (#108): lamps, benches, bins, crates, drums, stoves, 3 horse carts, the engine's 1924 truck and tourer. Page 9.0 MB.

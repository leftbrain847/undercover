# Overnight queue 0.0.06 (from J's UAT, 2026-12-21 00:20 to 01:46)

Read `rules.md` first. Numbers (#) are J's UAT items. Work top to bottom within your lane. Mark each item `[x]` with its PR number when it merges.

Done means merged on green CI with a test that fails before and passes after (visual items: a headless screenshot in the PR at 430x932, plus #stats fps).

## Decisions already made (don't reopen)
- **Rules:** tackle, take outfit, drag, hide, free, doors, exfil. Items stay off (`SIM.actions`). Rank chains: general > colonel > sergeant > private; chef > line cook; server > bus boy. Chains don't question each other. A body found raises alertness and never ends the run.
- **Pad:** ▲ tackle, ▼ body (drag, then ▼ again hides), ◀ outfit, ▶ use. No new forced double-presses. ◀ dresses your comrade only when he's in range (#14).
- **Look:** realistic, matching the MakeHuman bodies. Drop the toon material for props. General off-white with sash, colonel dark blue, sergeant tan, private green; hero and prisoner in camo fatigues and a light green t-shirt.
- **Skin (#13):** everyone draws from one shared range of tan shades, varied per person by seed. Nothing ties tone to a side, rank or role.
- **Defaults taken** (J can overrule in questions_for_j.md):
  - Sprinting in a guard's view adds a little suspicion.
  - Camera ranges: zoom 0.5–2.5×, height −1.5 to +12 m, player 20–80% (default ~33%).
  - Evacuation takes ~90 s of boarding plus the walk.

## 3D_engine lane E0: Docs that make games use the engine (session E1 does this first, ~1 hour)
J (01:50): new repos keep rebuilding what 3D_engine already has, because nothing tells them what's there.
- [ ] `docs/CATALOG.md` in 3D_engine, written as "I need X → use Y": every capability (people, faces, uniforms, outfit swaps, crowds, motion and takedowns, towns and walls, walk grid, buildings, interiors, props, vehicles, fireplace and flame, liquid, cameras and camera views, wall cutaway, the pad, budgets and look), each with the module, a 5-line usage snippet, which game uses it today, and its limits. Plus what the engine does NOT have yet, so a game builds it in the engine rather than locally.
- [ ] `docs/START_A_GAME.md`: vendor it (check_vendor, like football_game), useKit, the minimum scene (town, people, camera, pad), how to run headless tests and the phone budget, and "build it in the engine first" as the rule, with when a local piece is OK (truly game-specific).
- [ ] The README's top links those two docs, and CLAUDE.md says: "Before writing any 3D code in another repo, read docs/CATALOG.md".
- [ ] Each lane below updates CATALOG.md in the same PR as the capability it adds.
- [ ] For J tomorrow (not tonight): a fleet-sweep adding "check 3D_engine docs/CATALOG.md before building any 3D piece; build missing pieces in the engine" to sprint_template's and app_builder's CLAUDE.md, and to every 3D game repo.

## 3D_engine lane E1: World (one session)
- [ ] #12 Move world_builder's era pieces into the engine (kits/1924 or src as fits):
  - horses (`web/street_horse.js`, `horse_gait.js`) for cart horses and mounted officers
  - street vehicles (`street_truck.js`, `street_vehicles.js`)
  - Poly Haven CC0 models from `public/street/models`: barrels, barrel stove, crates, hand truck, sectioned ladder, folding stool, painted bench, street lamp, metal trash can, manhole cover (no trash bag)
  - the textures in `public/street/tex` and the sky
  - credits for every asset, phone-size copies (`tools/phone_assets.py`)
- [ ] #12 Occupied-town props from basic pieces: sandbag wall, checkpoint barrier, sentry box, flagpole with flag, barbed wire for wall tops.
- [ ] #15 Solid objects: everything solid (trees, props, furniture, vehicles, walls) is placed through the town spec or interiors, and the walk grid (`town_walk.js`) blocks it with a per-type footprint. Solid vs decoration is set per type.
- [ ] #6 Interiors framed for a phone: room layouts deeper than wide, or a camera fit that fills portrait and landscape.
- [ ] #7 Walkable interiors: each interior exposes its floor rect, door gap, walls and solid furniture as a walk grid, so a game can move people inside and exit through the door gap.

- [ ] Rooms as finished scenes (J, 02:17): each of the five game rooms (tribunal, jail cell with its office, kitchen, dining room, balcony) dressed as a finished scene: furniture, era props and lighting, every solid piece blocking movement, NPC stations lined up with the furniture, the hiding spots visible. A headless screenshot of each room in the PR. The other ~17 buildings stay shells tonight.
- [ ] Reuse first (J, 02:17): before building anything new, take it from what 3D_engine already has, or transform it cheaply (recolour, retexture, rescale, re-key a clip) into something right for 1924 or useful in play. Note each reuse in docs/CATALOG.md. Candidates, cheapest first:
  - modern kit furniture (100 recipes) recoloured to 1924 wood and brass: desks, filing cabinets, wardrobes (wardrobes double as hiding spots)
  - flame.js: wall lanterns, the general's cigar ember on the balcony, the stove fire, torches at the gate
  - motes.js: cigar smoke, chimney smoke, dust in the jail
  - liquid.js (tomb's water): the river on the west edge, a plaza fountain, spilled soup and wine
  - vehicles: parked horse carts and the convoy truck, whose cart beds double as hiding spots
  - ladders.js: a few rooftop routes (stealth paths over the streets)
  - whip_rope.js: flag ropes, washing lines, the ropes on the prisoner
  - stepping_stone.js: the residence garden path
  - stadium crowd shader: cheap onlookers at the execution and the general's speech
  - portrait.js + faces.js: sepia dossier portraits of the targets for the briefing and pause sheet, and a "wanted" poster of the hero after an alarm
  - casual_outfit.js: townsfolk to fill the streets
  - expressions.js: a startled face when someone turns suspicious
  - broadcast.js camera rails: a short convoy-arrival intro shot
  - 1924 furniture verbs (sit, use counter): blending in. Sitting at a desk or working a counter in the matching outfit lowers suspicion (Undercover sim, U3)

## 3D_engine lane E2: People and motion (one session)
- [ ] #17 Locomotion: football's mocap walk, jog, run, sprint and backpedal (`kits/football` motions, `gait.js` foot planting) into the shared motion set, blended by speed, for any figure. No shrugging shoulders, natural knees.
- [ ] #17 Clothing fit: the fatigues' t-shirt flares at the shoulders and bunches at the belt. Fit it to the blue-shirt-and-jeans lighthouse standard.
- [ ] #16 Moves built from existing clips:
  - vault low walls (`hurdle`)
  - climb a wall (`catch_high` reach + `get_up` on `ladders.js`'s climb phase)
  - crouch-walk (`stance2` + slowed run)
  - slide into cover (football `slide` or tomb's `SLIDE_CLIP_CFG`, then `get_up`)
  - drag backwards (`backpedal` + drag pose)
  - hit and fall (`stumble`, `fall_*`, `down`)
- [ ] #13 Crowd skin option: a shared tone range with per-person seeded variation, and faces varied by `faceSpec` seeds.

## 3D_engine lane E3: Controls and camera (one session)
- [ ] #18 Move the flick pad (Undercover `src/render/flick_pad.js`, `pad_draw.js`, `controls.js`; football `two_thumbs.ts`, `control_places.ts`) into the engine:
  - arm words when an action is available
  - a left/right side swap (football's `DEFAULT_CONTROLS_SIDE`), saved per device
  - a camera button slot above the pad
  - pad tests, including #21's double-▼ hide
- [ ] #20 Camera views: adjustments are offsets from the chosen camera, and the game supplies fixed ranges in its config (football's model). Ranges never change with the starting camera.
- [ ] #10 Auto camera v2 (engine part), from tomb's `AUTO_CAM_CFG` (ease 0.45 s, look-ahead, auto returns 2 s after the last touch):
  - follows the street the hero moves along, using road axes from the town plan
  - pulls back with speed
  - a quick swipe at a crossroads snaps 90° to the side street; a slow drag lingers between streets
  - blends toward a focus point the game supplies each frame

## Undercover lane U (one session, Opus coordinator, Sonnet subagents in worktrees)
### U1: sim (`src/sim`, `data`): no engine dependency, start at once
- [x] #2 End-of-run recap: `over.recap` lists the cause chain (who spotted you and why, then alarm, combat, the truck). (#31)
- [x] #3 Challenge beat: suspicion builds more slowly in rooms; a "You there, who are you?" stage of a few seconds sits between suspicion and the alarm. (#33)
- [x] #4 Evacuation takes time: boarding ~90 s plus the walk, and the truck leaves after that, not at once. (#35)
- [x] #8 `over.result` is "complete" when the general is down, and `state.prompt` asks you to slip away once he is. (#37)
- [x] #14 Dress comrade (◀ when a downed body and your freed comrade are both in reach). The freed prisoner can be seen: suspicious in rags, rank rules in a disguise. Move the entry/exit point to a perimeter wall edge about equidistant by walking route from the jail and the truck stop, computed from the walk grid. He leaves on his own; you exfil there. (#42)
- [x] #19 Sprint: walk 1.4, jog 3.2, sprint 5.5 m/s by stick push; sprinting in view adds a little suspicion. (#45)
- [x] #22 Flow: a count of consecutive clean actions within a few seconds, unseen; it resets when seen or idle. Exposed in state. (#46)
- [x] #10 `state.focus`, the look-at point from a fixed priority list: (#47)
  1. the gun aimed at you in combat
  2. a suspicious watcher (0.5 or more)
  3. a target within ~20 m
  4. the nearest free stash while carrying
  5. otherwise null (follow the street)
- [x] #11 Input log and rewind: record every act with its sim time; `rewind(t)` rebuilds from the seed and replays. Speed is SIM.timeScale. (#50)
### U2: renderer quick wins, no engine dependency
- [x] #1 Log lines stay up ~4 s, wrap, and sit where they're seen (above the pad, not over the action). (#34)
- [x] #5 Score lines use objective labels ("Took down Colonel Ruffo"). (#36)
- [x] #8 End title from `over.result` ("Mission complete" or "The truck has left"); show the slip-away prompt. (#38)
- [x] #2 Show the recap on the end screen. (#39)
- [x] #9 Minimap rotates so the camera's view is always up; the hero's arrow stays centred; a small N marker. (#41)
- [x] #11 1×, 2×, 4× speed in the pause sheet; rewind (back 10 s, back 1 min, scrubber) only with `?uat=1`. (#44)
- [x] #22 Subtle flow feedback: the lit arm a touch warmer and a soft sound rising with the flow count. No combo text, no multiplier. (#48)
- [x] #20 Undercover's camera ranges in config (the defaults above). (#51)
### U3: adopt the engine as E1, E2 and E3 merge (re-vendor each time)
- [x] E1: the walled Boomtown preset, the ported era assets and occupied-town props, solid objects, and portrait-framed interiors. Delete the local town3d, interiors and props3d. (#71-#73, #77: rooms #72, props and solid objects #73, our own engine town spec #77; local interiors, props3d and town_plan.js deleted. Not used: street_1924 kit (16 MB), so the jeep and truck stay local.)
- [x] #15 Move the sim onto the engine's planTown and walk grid. The scripted-day tests must still pass. Delete `src/town/town_plan.js`. (#77)
- [x] #7 Walkable rooms: the sim tracks your position inside a room, walls stop you, and you exit through the door gap or ▶. People stand at their real spots. (#79)
- [ ] E2: locomotion, the new moves (sim: crouch at half speed and 0.6× notice range, vault points on low walls, climb only at the entry point), skin range, the clothing fit. Done: locomotion (#56), crouch (#60), entry climb (#66), skin range (#65), clothing fit (#59). Waiting: vault points need E1 low walls / solid objects.
- [x] E3: the engine pad with words and the side swap; camera above the pad; camera ranges; auto camera v2 fed by `state.focus`. Done: camera ranges (#55); dress comrade on the local pad + exit marker (#58). Done: re-vendor at engine b85e97d (#87); engine pad, side swap, camera above the pad, touch routing by where a touch starts (#88); auto camera v2 fed by `state.focus` (#89); final living copy (#90).

## Undercover lane R: reuse drop-ins (J, 2026-12-21 12:38; starts after the E3 adoption and its living copy merge)
Place engine pieces that already exist, indoors and outdoors where they make sense. No new gameplay; solid pieces go in the town spec so the walk grid blocks them. Settings in config objects.
- [x] Chimney smoke on a few roofs and dust in the jail (motes.js). (done: #93)
- [x] Wall lanterns around the town, lit at night (flame.js lantern). (done: #94)
- [x] A plaza fountain (liquid.js water). (done: #95)
- [x] Washing lines and flag ropes (whip_rope.js). (done: #104)
- [x] A stepping-stone garden path at the residence (stepping_stone.js). (done: #105)
- [x] Townsfolk in casual clothes on the streets (casual_outfit.js). (done: #106)
- [x] A startled face when someone turns suspicious (expressions.js, hooked to the sim's suspicion). (done: #107)
- [x] Vendor the street_1924 kit (phone copies): street props (barrels, crates, lamps, benches, trash cans, barrel stove), parked horse carts and horses, and the engine's convoy truck and jeep in place of the local low-poly ones. (done: #108)
- [x] Report the page size before and after, and the headless load time; one UAT for J to check load time on his phone. No size cap: J (12:36) says load time on his phone is the check. (done: 5,157,432 B at the start of lane R, 6,324 KB before the street kit, 9,028 KB after; headless smoke 16.5 s, 18.0 s after textures, 18.9 s after the street kit, each including a fixed 15 s wait; the UAT is in the report.)

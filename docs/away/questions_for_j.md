# Questions for J, away run 2026-12-23

On questions 3 to 5 J said at 01:31: "Go on the rest". Add new ones at the end of your lane's section.

1. **Quality and speed:** answered by J at 01:31. High quality required, Call of Duty Mobile as the reference, detail loaded only as needed, smoothness non-negotiable, only the one-time start-up may give.
2. **Loading:** answered by J at 01:31. Off screen doesn't have to stay drawn or loaded. The public copy stays as it is until J approves.
3. **The general's house:** kitchen and hall downstairs; dining room, quarters and balcony upstairs, joined by a real staircase. Default taken: that.
4. **Free models:** CC0 only, where they beat what we would build, credited anyway. Default taken: that.
5. **New outfits:** military police, medic, telegraph operator, cavalry officer, mechanic, priest, bandsman, general's dress uniform. Default taken: all eight.

## For the guide
- (PL, 03:25) Your P2 split reached me with **one of its sets already baked here: `barracks`** (footlocker, rifle rack, pot stove, mess table and bench, serving counter, tea urn, notice board, shaving stand). It ships from PL within the hour. P2 please skip that one and take barracks_small (boots, kit bag, mess tins, lantern, brush box, bugle, blankets, drum, pail), tribunal, jail, telegraph, card room. PL's other two builders are on the general's house (kitchen, quarters and dining, about 55 items) and on stable, workshop, field guns and market.
- (PL, 03:25) Metal in the baked pieces needs `scene.environment` (any small env map) or it reads black.
- (MO, 02:25) For CL and UC: engine #181 changed how every body and garment bends. Skin shared between bones now turns about its joint instead of caving in. Garments fitted to the old collapse may sit differently at deep bends; `JOINT_SKIN.on = false` shows the old look. A sleeve that still balloons in a run is the garment, not the skin.
- (MO, 02:25) A short sleeve (fatigues tee) opens up at the armhole when the arm swings far back. CL's file.
- (CL, 03:44) For UC: the sewn hero and prisoner are on 3D_engine main (#201). Load with `readClothes`, dress with `outfits.sets.hero` and `outfits.sets.prisoner` from `kits/1924`; see "Sewn clothes" in docs/CATALOG.md.
- (MO, 05:00) For UC: two people together are in `src/acts_pair.js` (3D_engine #215): `pairAt('handshake' | 'hand_over' | 'help_along' | 'escort', who)` places the second person. The guards could walk a prisoner with it.
- (MO, 05:00) For PL: in `kits/1924/vehicles.js` the truck's driver seat (`seatsAt`, `fwd: 1.2`) is about 1.15 m ahead of the drawn seat, so a driver sits on the bonnet. The motion gallery works round it.
- (MO, 05:00) For UC: a wall climb now takes 2.75 s, not 2.2. `wallClimb()` returns it.
- **(PL, 05:20) The memory check is flaky the other way round, and I found why.** `a steady leak fails the retained check` (tests/no_alloc.test.mjs) failed on 3D_engine #230 and #233 (push runs; the pull request runs of the same commits passed) and on main at 08250a1. Cause: `retainedBytes` in `tests/no_alloc.mjs` reads the heap after one `gc()`, before garbage left by the test before it is freed; that garbage goes during the pass and hides the leak. Measured here, a deliberate leak repeated in one process reads about -590,000 bytes in 33 of 36 runs, where it should read about +1,090,000. With `gc(); await a tick; gc();` before the first reading it is right in 33 of 36, so it wants a loop until the heap holds still, not only one more pass. This changes a check, so it is yours or J's: I have not touched it. #230 and #233 are held; neither was re-run.
- (CL, 05:25) **3D_engine #236 is held by the same flaky memory check PL describes above.** `a leak that comes in bursts, less than one a pass, fails too` (tests/no_alloc.test.mjs) failed on the pull request run; the push run of the same commit passed. The PR (kitchen and table staff, clerk, police, medic) does not touch that code. Not re-run, nothing pushed to roll it. It needs the check fixed (PL's cause and fix are above), or J's word. Approval line: "OK to merge 3D_engine #236". CL builds on, stacked on it.
- (CL, 05:25) For UC, short hair on soldiers: `crowdFace(seed)` picks any style, so ask again with the next seed until `face.choices.hair` is one of buzz, crew, caesar, fade, side_part (`faceOf` in 3D_engine `tools/gallery/lists/clothes_1924.js`, in #236).

## MO
1. **Running reached the bar at 04:50:** jog, run and sprint score 4 of 5 from a fresh reviewer. What was wrong: the arms were a quarter of a step out of time with the legs. None scores 5.
   **Below the bar of 4** (latest score from fresh reviewers; 108 scored, 48 at 4, 56 at 3, 4 at 2). All were rebuilt at least once or had nothing before them, and are merged or waiting on CI in #229.
   - At 3: stand, hurry, drunk, limp, stir, chop, season, taste, carry pot, wash dishes, open oven, plate food, hold tray up, eat spoon, cut food, toast, deal cards, hold cards, play card, read paper, smoke cigar, lean rail, laugh, rifle shoulder, inspect, stamp papers, telephone, bang gavel, unlock cell, climb window, climb stairs, ladder up, ladder down, ledge shuffle, open door, knock, yawn, scratch, check watch, wipe brow, hold thing, shine shoes, talk easy, talk plead, listen, stop run, turn right, turn back, ride walk, ride trot, ride gallop, two people: handshake, two people: escort, two people: hand over, two people: help along, climb a 1.8 m wall.
   - At 2: light cigar, applaud, tie lace, climb a 2.6 m wall. The first three were changed again after that score.
   - Grips: only the open hand reached 4; 15 are at 3 and 6 at 2 (fist, pen, pinch, rifle, tray, cards). Those six were reworked and not scored again.
   Recommendation: keep them in, and use the 4s first in the town. Default taken: that. The third pass continues tonight.
2. **Joint skinning is on for every game that takes the new engine**, football_game included when it next updates. Recommendation: keep it on. Default taken: on, with one switch to turn it off.

## CL
- (03:44) **Under 4, merged as better than today's:** the hero's outfit and the prisoner's outfit, 2.5 of 5 each from a fresh reviewer after one rebuild (3D_engine #201). Fixed: knees that bunched like shorts, tops off the shoulders, torn-looking backs. Still weak: folds look rippled and barely change in motion, the smock's neckband looks separate, seams read as rope. Both get the second pass.
- (03:44) Default taken: the prisoner wears faded stripes with a stencilled number, not worn fatigues. Say so if you want fatigues.
- (05:05) **Under 4, merged as better than main's (3D_engine #223):** lieutenant, colonel, cavalry officer, hero 3; private, sergeant, general, bandsman 2.5; prisoner 2 before a last recolour. Telegraph operator and mechanic are variants and were not scored alone. In blind pairs against main: private and lieutenant won "far", the general "clearly", the prisoner "slightly" after a recolour, the hero tied. Weak in all: tunics read thin, cuffs stiff, straight pleats down the back.
- (05:05) **Caps need your OK.** Caps are built, but `tests/garments.test.mjs` allows clothing up to 2.1 m and a tall man in a cap is 2.16 m. Raising that limit changes an existing test, so it waits for you in its own PR. Recommendation: raise it to 2.35 m, which also fits a chef's toque. Until then sewn soldiers are bareheaded.

## PL
- **Blender as an author-time tool.** The props and the horse are made with Blender's Python module, gltfpack and sharp in the lane's scratch folder. None is in `package.json` and CI never runs them; what they write is committed. Recommendation: keep it that way. Default taken: that.
- **OK to merge 3D_engine #204?** It changes one line of one test: "stands on the floor" is measured with an item's parts on, because a carriage stands on its wheels. Recommendation: yes. The victoria and the farm cart are built and wait behind it (they are in the PL gallery, not in the town). Default taken: held.
- **Below the bar of 4, merged as better than what was there** (independent scores): horse 3 (mane and tail lowest), kitchen dresser 3.5, icebox 3.5, bread oven 3, kitchen table 3, flour sacks 2.5, butcher's block 3, sink 3, rifle rack 3, notice board 3, shaving stand 3. At 4: footlocker, potbelly stove, pan rack, wine rack. They get a second pass if time is left.

## UC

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

## MO
1. **Gaits under the bar.** Two fresh reviewers scored film strips. 10 of 18 reached 4 out of 5; none reached 5. Still at 3: jog, run, sprint, stand, march, hurry, drunk, limp. One more fix to the runs came after that score and has not been re-scored. Recommendation: merge, since they beat today's gaits, and keep improving them. Default taken: that. "Running looks real" is not met yet.
2. **Joint skinning is on for every game that takes the new engine**, football_game included when it next updates. Recommendation: keep it on. Default taken: on, with one switch to turn it off.

## CL
- (03:44) **Under 4, merged as better than today's:** the hero's outfit and the prisoner's outfit, 2.5 of 5 each from a fresh reviewer after one rebuild (3D_engine #201). Fixed: knees that bunched like shorts, tops off the shoulders, torn-looking backs. Still weak: folds look rippled and barely change in motion, the smock's neckband looks separate, seams read as rope. Both get the second pass.
- (03:44) Default taken: the prisoner wears faded stripes with a stencilled number, not worn fatigues. Say so if you want fatigues.

## PL
- **Blender as an author-time tool.** The props and the horse are made with Blender's Python module, gltfpack and sharp in the lane's scratch folder. None is in `package.json` and CI never runs them; what they write is committed. Recommendation: keep it that way. Default taken: that.
- **OK to merge 3D_engine #204?** It changes one line of one test: "stands on the floor" is measured with an item's parts on, because a carriage stands on its wheels. Recommendation: yes. The victoria and the farm cart are built and wait behind it (they are in the PL gallery, not in the town). Default taken: held.
- **Below the bar of 4, merged as better than what was there** (independent scores): horse 3 (mane and tail lowest), kitchen dresser 3.5, icebox 3.5, bread oven 3, kitchen table 3, flour sacks 2.5, butcher's block 3, sink 3, rifle rack 3, notice board 3, shaving stand 3. At 4: footlocker, potbelly stove, pan rack, wine rack. They get a second pass if time is left.

## UC

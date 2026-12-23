# Queue, away run 2026-12-23 (0.0.08)

Work your lane top to bottom. If you finish, take "When the lane is done". Counts are floors, not targets to stop at.

## Lane MO: movement (3D_engine)
Your files: `src/motion*.js`, `src/locomotion.js`, `src/moves.js`, `src/takedowns.js`, `src/arm_pose.js`, new motion modules, the body's rig.

- [x] MO1 **Measure first.** A motion checker that reports, for every clip and every frame: bone lengths and body widths against the rest pose (nothing may stretch or shrink), foot sliding, foot through floor, knee and elbow limits, joint speed spikes, loop seam. Run it on today's clips and write the list of what fails.
- [x] MO2 **Gaits rebuilt:** stand, walk, brisk walk, jog, run, sprint, plus starts, stops and turns. J calls running still too unrealistic. Look for: weight and vertical bounce, hip and shoulder counter-rotation, arm swing from the shoulder with bent elbows, heel-to-toe roll, lean into speed and turns, a head that stays level. Proportions perfect in every frame, including skin at shoulders, hips and knees.
- [x] MO3 **Gait variety:** at least six ways of walking by role and mood (soldier's march, officer's stroll, waiter with a tray, tired cook, injured, sneaking), so a crowd never moves in step.
- [x] MO4 **Hands.** The rig has one finger joint and a thumb. Build a detailed hand for near views with real finger joints and named grips (relaxed, fist, point, hold cup, hold spoon, hold cigar, hold rifle, flat push). Opt-in, so football_game's body asset and tests are unchanged.
- [x] MO5 **50+ new motions**, each with entry, loop where it applies, and exit, hands and feet on their targets (use IK to a target the game passes in):
  - Climb and traverse: step up on a crate, climb on a table, pull up a wall, drop down, climb stairs, descend stairs, ladder up, ladder down, climb through a window, squeeze along a ledge, duck under a barrier.
  - Kitchen: stir a pot, chop, knead, season, taste soup, lift a lid, carry a pot, wash dishes, open an oven, pour wine, plate food, carry a tray, sweep.
  - Table and leisure: sit down, stand up, eat with a spoon, cut with knife and fork, drink, toast, light a cigar, smoke, lean on a rail, deal cards, hold and play cards, read a paper, laugh, applaud.
  - Military and office: salute, attention, at ease, rifle shoulder, present arms, inspect a man, march turn, write, stamp papers, tap a telegraph key, telephone, bang a gavel, search a man, unlock a cell.
  - Everyday and stealth: open a door, close a door quietly, peek round a corner, pick up, put down, knock, yawn, scratch, check a pocket watch, wipe brow, warm hands, shine shoes, tie a lace, pray, talk (three kinds), listen, shrug, look around startled.
- [x] MO6 **Seated rider and driver poses** for horse, wagon and vehicles (the seat anchors exist).
- [x] MO7 A motion gallery page in `tools/` to step through every clip on several bodies and outfits.
- When the lane is done: two-person moments (handshake, hand over an envelope, help an injured man walk, escort a prisoner), then a second pass on the lowest scores.

## Lane CL: clothes (3D_engine)
Your files: `src/tailored.js`, `src/cloth.js`, `src/gear.js`, `src/casual_outfit.js`, `src/underwear.js`, `kits/1924/uniforms.js`, `kits/1924/staff.js`, new garment modules.
The fit standard is the blue shirt and jeans (`casualOutfit`). Known fault: a sleeve cap balloons at the shoulder in a run.

- [x] CL1 **Hero and prisoner, taken slowly.** Rebuild both. Hero: a worn work shirt or jacket, trousers, belt, boots. Prisoner: coarse, loose, ill-fitting prison cloth. Real construction: collar, placket, cuffs, seams, hems with thickness, pockets, buttons. Cloth weight shows in how it hangs, folds at elbows, knees and waist, and settles after a stop.
- [x] CL2 **How cloth moves.** Folds that follow the pose (cheap enough for the whole cast) plus simulated hems, skirts and loose sleeves for people near the camera. Fix the running sleeve at its cause. No skin through cloth in any MO clip: write that as a test over the clip library.
- [x] CL3 **Cloth materials:** wool serge, cotton drill, linen, coarse canvas, leather, silk, brass and braid, each with its own weave, sheen and wear.
- [ ] CL4 **All military uniforms** to that standard: every existing cut and rank, with caps, belts, holsters, boots or puttees, medals, boards and braid.
- [x] CL5 **Kitchen and wait staff:** chef, line cook, waiter, bus boy, with aprons that hang and swing.
- [x] CL6 **New outfits:** military police, medic, telegraph operator, cavalry officer with riding breeches, mechanic, priest, bandsman, general's dress uniform with sash and cape. Add others that fit a 1920s Latin American base.
- [ ] CL7 Every outfit on at least four body shapes, and swapped at run time (disguises) with no gap or clipping.
- When the lane is done: townspeople's clothes (suits, dresses, shawls, straw hats, ponchos), then a second pass on the lowest scores.

## Lane PL: places and things (3D_engine)
Your files: `kits/street_1924/`, `kits/1924/props.js`, `kits/1924/period_furniture.js`, and a new kit `kits/base_1920s/` for tonight's items.
Every item: a name, footprint, solid or not, spots and verbs where people use it (sit, open, hide), a near level that loads on demand plus middle and far levels, and a CATALOG entry. The old 400-triangle budget and its test stay for the old props; the new kit has its own.

- [x] PL1 **The pipeline:** one way to go from a detailed shape to a small game mesh with baked maps and shared texture sheets, compressed with what three.js already ships. Prove it on five very different items, then use it for everything.
- [ ] PL2 **Horse and carriage, up to standard.** The horse is a low-poly download today. Correct anatomy and muscle, mane and tail, tack and harness, walk, trot and idle with grounded hooves, ear and tail movement. Carriage: wood, iron tyres, springs, upholstery, lamps, reins that connect.
- [x] PL3 **Other sub-par pieces:** go through everything the game shows today, list what looks old, and rebuild it: jeep, armoured truck, checkpoint, sentry box, sandbags, flagpole and flag, torches, crates, pots, weapons, execution post.
- [x] PL4 **100+ distinct items**, in the order the player meets them:
  - General's house, kitchen: cast iron range, copper pans, hanging rack, butcher's block, enamel sink, icebox, dresser with plates, spice jars, bread oven, soup tureen, knives, baskets of produce, sacks, wine rack, bell board.
  - Dining room and hall: long table, carved chairs, linen, place settings, candelabra, chandelier, sideboard, decanters, gramophone, portrait in gilt frame, grandfather clock, rug, potted palm, coat stand, console table, mirror.
  - General's quarters and balcony: canopy bed, writing desk, leather chair, globe, safe, wardrobe, washstand, humidor, ashtray, sword on a stand, map on the wall, radio set, wrought iron table and chairs, awning, balustrade.
  - Tribunal and jail: judge's bench, gavel, witness stand, benches, flag stand, law books, scales, typewriter, filing cabinet, cell bunk, bucket, bars and door, key rack, gun rack, warden's desk, manacles.
  - Barracks and mess hall: iron bunk with bedding, footlocker, rifle rack, stove, boots, kit bag, mess table and benches, tin plates and cups, serving counter, urn, notice board, shaving stand, lantern, boot brush box.
  - Telegraph and card room: telegraph key, sounder, batteries, switchboard, candlestick telephone, pigeonholes, wall clock, card table, chips, cards, bar, bottles, stools, billiard table, upright piano.
  - Street, stable, workshop and market: hay bales, trough, saddle rack, anvil, forge, workbench, tyre stack, fuel drums, hand pump, wheelbarrow, field cannon, ammunition crates, field telephone, market stall, fruit crates, water jars, shoeshine stand, handcart, bicycle, street lamp, fountain, wrought iron bench, poster column, church pews, altar, confessional, bell, bank counter, vault door, printing press, barber's chair, cigar maker's bench.
- [x] PL5 A gallery page in `tools/` for the whole kit: turntable, true scale beside a person, size in bytes, triangles, draws.
- When the lane is done: small clutter that makes rooms feel lived in, then a second pass on the lowest scores.

## Lane UC: Undercover (undercover, plus rooms and loading in 3D_engine)
Your files: all of undercover except these run files; in 3D_engine `src/interiors.js`, `src/interior_walk.js`, `src/town_walk.js`, `kits/1924/interiors.js`, `kits/1924/regime_rooms.js`, new loading modules. Engine PRs also use the `uc-` prefix.

- [x] UC1 **Measure first:** bytes and time to first playable frame, draws, triangles and memory by scene. Write the numbers down so every later change is compared with them.
- [x] UC2 **Split loading:** a test build that is not one file. The town and nearby people load first; each room, outfit and motion set streams in before you reach it, off the main thread, with materials compiled ahead. Start-up: aim for 5 seconds, 10 at most. A streaming manager in the engine picks each thing's level by its size on screen, loads near levels on approach or zoom, and unloads what is off screen or far, under a memory budget. No hitch at a door or on a zoom. The one-file build keeps working for the public copy, unchanged tonight.
- [x] UC3 **Real stairs.** Today "Up to the balcony" is a teleport and the walk grid has one floor. Give the engine walkable stairs and more than one floor, then rebuild the general's house: hall and kitchen below; dining room, quarters and balcony above. Guards, staff and the general use the stairs on their schedules. The general eats and smokes upstairs. If an existing test expects the old layout, put that change in its own held PR and stack on it.
- [x] UC4 **Light and finish within the phone budget:** contact shadows, baked room light, window light, warm lamps, smooth edges, colour grading.
- [x] UC5 **Bring lanes in** as they merge: re-vendor about every two hours from a green engine main; swap in new gaits, outfits, props and vehicles.
- [ ] UC6 **Fill every building with purpose**, gameplay rooms first: general's house, tribunal, jail, telegraph office, barracks with a mess hall, card room. Then the rest: docks, warehouse, rail yard, ironworks, bank, newspaper, diner, club, church, market, boarding houses and flats. Each room is laid out for what people do there, with clear walking paths, at least one hiding place where it makes sense, and people using the furniture.
- [ ] UC7 **People use the new motions** in their schedules: cooks cook, the officer tastes the soup, guests eat and toast, the general smokes on the balcony.
- [ ] UC8 **Full play-through by script** at phone size: enter every room, use the stairs, finish a run. No errors, nobody stuck, pictures of each room.
- When the lane is done: compare every room with its UC1 picture and rework the three weakest.

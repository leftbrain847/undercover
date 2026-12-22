# 3D_engine is vendored (2026-12-20)

`vendor/3d_engine/` is a pinned copy of leftbrain847/3D_engine (kits 1924, football and street_1924, whose people/ folder holds the townspeople), made by the engine's
`node scripts/vendor.mjs ../undercover --kits=1924,football,street_1924` from a clean engine `main`. Never edit it: re-vendor.
`tests/vendor.test.mjs` runs the copy's `check_vendor.mjs`, so a hand edit fails CI.

- Bodies: the football kit's MakeHuman body (CC0) with its detail levels; dressed by the 1924 kit's uniform and staff
  cuts per sim outfit key (`src/render/uniform_map.js`). Outfits the engine lacks (hero, prisoner, underwear) keep the
  stand-ins in `src/render/people3d.js`, which are also the far level.
- Motions: the football kit's library (idle, walk/jog/run blend, `tk_behind`, `fall_forward`) until the engine's takedown
  set lands.
- Assets are inlined into the page by `scripts/build.mjs` (`?bytes` imports), so the snapshot stays one file.

## Rooms are the engine's (2026-12-21)
The tribunal, jail (warden's office and cell block in one room), kitchen and dining room are built by the engine's
`buildInterior` (kits/1924 finished rooms, 3D_engine #155) through `src/render/rooms.js`, which only holds game choices:
sizes, palette, who stands at which engine spot, and the fit options for `roomCameraFit` (#153). The room camera is the
engine's fit (whole room on screen, portrait or landscape) and sets the controls' yaw so the stick stays screen-relative.
The balcony stays on the residence in the town.

## Props are the engine's (2026-12-21)
Items, the body stashes, the gate checkpoint, sentry boxes, sandbags, the flagpole and the barbed wire on the wall top are
3D_engine's 1924 props (`kits/1924/props.js`), listed in `data/town.json` (`objects`, `wallWire`) and read by both the
renderer (`src/render/props.js`, merged by material) and the walk grid (`src/town/objects.js`): solid kinds block walking by
their own footprint (engine `PROP_SOLID`). Sight is separate from walking: only walls, water and props at least
`OBJECTS.sightH` (1.4 m) tall stop a line of sight, so you see over sandbags and under the barrier arm
(`plan.sight`, `seeThroughAt`). Gate torches and the general's cigar are `flame.js` / `motes.js`. The jeep and truck stay
local: the engine's meshes are in the 16 MB street kit, not vendored.

## The town is an engine town spec (2026-12-21)
Undercover's 90 x 140 m walled town is `data/town_spec.json` (3D_engine `planTown` spec: roads, sidewalks, lots, places,
perimeter and terrace walls), generated once from the old Boomtown plan and kept by hand now. `data/town.json` keeps the
game's own keys (spots, rooms, stashes, objects, the gate). The engine draws the ground, roads, parks, river and walls
(`buildTown`); each building is `buildBuilding` on its own materials so the camera can fade one at a time. The engine's
frame is the game's plus a 2-cell margin (5 m); `src/town/world.js` shifts the walk grid back (`grid.x0 = grid.z0 = -off`) so
game metres, spots and tests are unchanged. The sim walks `townFindPath` on the engine walk grid (`src/town/world.js`),
which replaced `src/town/town_plan.js`. Roads are three cells (7.5 m) wide; the terrace wall now blocks walking.
Local dress: the gate towers, flags and sign, the balcony, the execution post, the jeep and truck (`src/render/town3d.js`).

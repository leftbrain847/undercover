# 3D_engine is vendored (2026-12-20)

`vendor/3d_engine/` is a pinned copy of leftbrain847/3D_engine (kits 1924 and football), made by the engine's
`node scripts/vendor.mjs ../undercover --kits=1924,football` from a clean engine `main`. Never edit it: re-vendor.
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

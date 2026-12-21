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

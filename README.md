# Undercover

A phone-first 3D stealth game: one scripted 20-minute level in a walled 1920s town run by a pompous military regime.

## Run
```
npm install
npm run build        # dist/undercover.html: one self-contained page (three.js inline)
```
Open `dist/undercover.html` in a browser (about 11.7 MB: 3D_engine's bodies, townspeople, motions and textures are inlined).

The engine lives in `vendor/3d_engine/` (never edit it; re-vendor from 3D_engine with `node scripts/vendor.mjs ../undercover --kits=1924,football,street_1924`). See docs/decisions/engine_vendor.md.

## Test
```
npm test
```

## Deployed
- Live: https://leftbrain847.github.io/undercover/ (the whole game; add `#unpacked` to turn picture packing off and compare; `.github/workflows/deploy.yml` puts it up after every merge to `main`, if the tests pass)
- Day snapshot: `snapshots/2026-12-20 - Undercover.html` (public; frozen, never edited)
- `live/Undercover.html`: the smaller one-file copy, from before the live page

## Ship a sprint day
Set `project` in `sprint.config.json`, then freeze the day's page:
```
node scripts/snapshot.mjs <page.html>            # private
node scripts/snapshot.mjs <page.html> --public   # opts in to the public sprint site
```
Commit `snapshots/` and merge the PR to `main` the same day, before midnight ET: the index's nightly refresh reads only `main`, so a snapshot left in an open PR is a lost day. Then prove it landed from an index_engine checkout: `python tools/check_day.py OWNER/REPO --project "Project" --public` must say `OK`. Public pages still have to pass the refresh's UAT and secret scan.

After the day, merging to `main` is the release: the live page above is rebuilt and the homepage tile opens it (docs/decisions/live_page.md). Nothing to run, and never a new snapshot.

The tile's picture and clip come from `demo/tile.html`, recorded play. Record it again when the look changes: `node demo/make_tile.mjs`.

# Measurements

`npm run build && node scripts/measure.mjs dist/undercover.html /tmp/out --json=docs/measure/<name>.json`

Same machine, software renderer (SwiftShader), 430x932 at 1x. Times only compare before with after: they are **not** phone times.
Draws and triangles are one frame with its shadow pass averaged in (the shadow map redraws every other frame).

## UC1, before the 0.0.08 work (main at 6ca8011, one-file build)

| | |
|---|---|
| Bytes before the first playable frame | 6.07 MB gzipped (11.7 MB raw), all of it |
| First playable (software) | 15.2 s |
| Longest single stall while loading | 1.6 s |
| Heaviest outdoors | street 286 draws, gate 231k triangles |
| Heaviest indoors | jail 243 draws, 238k triangles |
| Textures after visiting every room | 152 |

The per-scene numbers are in `uc1_before.json`.

## UC2, the split build and the new start (2026-12-23)

`node scripts/build.mjs --split && node scripts/measure.mjs dist/split /tmp/out`

| | before | split build | one-file build, same code |
|---|---|---|---|
| Bytes before the first playable frame | 6.07 MB | 4.92 MB | 6.07 MB |
| First playable (software) | 15.2 s | 6.0 s | 6.2 s |
| Scripts' memory after a tour of the rooms | 105 MB | 80 MB | |

Most of the time saved is work nobody could see: the page drew the whole town behind the loading screen every frame.

# What loads when (2026-12-23)

- **Two builds from the same code.** `npm run build` is still one file (the public copy). `node scripts/build.mjs --split` writes `dist/split/`: every
  `?bytes` import becomes its own file, read through `src/render/assets.js`. Use the split build for testing and for anything we host.
- **Behind the loading screen:** the body, the motions, everyone in the cast at the middle level, the town's textures, the street things, the rooms'
  shapes. Nothing is drawn while it loads. Then the shaders compile together in the background and one frame is drawn, still hidden, because the first
  frame is the one that sends everything to the GPU.
- **While you play** (`src/render/streaming.js`, 3D_engine `stream.js`): each room's shaders, textures and geometry as you come within 34 m of its door,
  and the townsfolk who come dressed. A walker first appears at least 35 m off or behind you, so nobody pops up in view.
- **Clothes** are fitted in a worker (`gear.worker.js`). Until a near level is ready the middle one stays. The one-file page has no worker and fits on the page as before.
- **Budget:** `tests/split_build.test.mjs` fails above 5 MB (gzipped) before the first playable frame.

## The rooms in full (2026-12-23)

- `src/render/rooms.js` still builds each room plainly at the start: it owns the walk grid, the spots and the furniture's places. `src/render/fine_rooms.js` puts the
  real walls, floor, ceiling, windows and mouldings in their place (3D_engine `room_shell.js`, `kits/street_1924/rooms`) when you come within 32 m of the door, and lets go of them again further off.
- **Light:** each room's is baked (`data/light/`, about 12 KB). After changing a room's size, furniture, windows or lamps run `node scripts/bake_rooms.mjs ../3d_engine <room>`; `tests/fine_rooms.test.mjs` fails until you do.
- The sun does not come through a ceiling: an unseen lid shades the people in the room you are in (`stage.js`).
- **Exposure:** the picture is tone mapped (ACES) and the exposure follows you in and out of doors, `STAGE.tone`.

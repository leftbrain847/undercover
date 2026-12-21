# Questions for J (0.0.06)

Sessions add questions here with their recommendation, take the recommended default, and keep going.

## From 3D World 0.0.06 (3D_engine lanes E0, E1)
- **Street assets as their own kit?** world_builder's Poly Haven props, surfaces and sky are ~16 MB. I put them in a new opt-in kit `kits/street_1924` instead of `kits/1924`, so undercover (which vendors 1924) doesn't grow unless it asks: `--kits=1924,street_1924`. Recommendation and default taken: separate kit. Say if you'd rather have one 1924 kit.
- **football_game's next re-vendor:** it has no `3d_engine.kits` list in package.json, so vendoring copies every kit, now including the 16 MB street kit. Recommendation: add `"3d_engine": { "kits": ["football"] }` to football_game's package.json before its next re-vendor (I didn't touch football_game tonight).

## From 3D Controls 0.0.06 (3D_engine lane E3)
- **Two flaky checks in 3D_engine CI are blocking merges (all lanes).** Same commit, one run green, one red, and nothing in the failing area changed:
  - `tests/no_alloc.mjs` retained-heap check: updateBoomerangSpin grew 777 KB on #139's first run (2026-12-21 07:14 UTC); updateMotes grew 410 KB on main at 04:20 UTC. Locally the same loop retains under 15 KB (9 runs).
  - `tests/skin_age.test.mjs` aging solve budget (450 ms): 453 ms on #139's second run; 481 ms on main at 04:29 UTC. Warm is about 210–270 ms; shared CI runners are slower.
  - Each PR gets two CI runs (push and pull_request), so a flake on either turns it red.
  - I'm not re-running, loosening or skipping them: that needs your OK. **Recommendation:** OK a high-risk PR that (a) takes the retained-heap reading as the lowest of 3 runs (a real leak grows every run, a one-off GC/JIT bump doesn't), and (b) makes the aging solve faster, or measures it as the best of 3. **Default taken:** checks left alone; a PR with a red run waits for you. Right now that's #139 (flick pad).

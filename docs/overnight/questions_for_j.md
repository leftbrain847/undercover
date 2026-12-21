# Questions for J (0.0.06)

Sessions add questions here with their recommendation, take the recommended default, and keep going.

## From 3D World 0.0.06 (3D_engine lanes E0, E1)
- **Street assets as their own kit?** world_builder's Poly Haven props, surfaces and sky are ~16 MB. I put them in a new opt-in kit `kits/street_1924` instead of `kits/1924`, so undercover (which vendors 1924) doesn't grow unless it asks: `--kits=1924,street_1924`. Recommendation and default taken: separate kit. Say if you'd rather have one 1924 kit.
- **football_game's next re-vendor:** it has no `3d_engine.kits` list in package.json, so vendoring copies every kit, now including the 16 MB street kit. Recommendation: add `"3d_engine": { "kits": ["football"] }` to football_game's package.json before its next re-vendor (I didn't touch football_game tonight).

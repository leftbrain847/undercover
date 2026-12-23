# Accidents you watch: falls and the payoff shot (2026-12-23)

- **He really falls.** The sim says where an accident leaves a victim (`state.felled` keeps who it took and from where; an accident with `lands` in `data/day.json` moves the body there). The way down is drawn by `src/render/falls.js`: pure functions of the animation's age, so it can be run at any speed and ends where the sim says.
- **The payoff shot** (`src/render/payoff.js`, config `PAYOFF`): an accident with a victim cuts to him for a few seconds in slow motion, then back to the player's view. A miss gets none. A new accident needs one entry in `PAYOFF.shots`.
- **The player is safe while it plays.** The sim is not ticked and nothing is logged, so no guard moves or shoots and a rewind reproduces the run. The shot's animations run on the shot's own clock.
- A tap or a key skips it. That touch ends on the letterbox, so it fires no gun and moves nobody.
- The room it needs is pinned in streaming before the accident is due. If it still is not built, the shot is skipped: never an empty room.
- On by default; the pause sheet has a switch, saved on the device.
- The fall pieces are local to this repo. If another game wants them they move to 3D_engine.
- **A shot is a list of cuts** (`PAYOFF.shots`): each with its own length, camera, look and lens, eased to `to`; `follow` and `ride` hang the look or the camera on a body as it is drawn. A one-view entry still works. Everyone moves by the shot's own clock.
- **The other two.** The chandelier over the head of the dining table is the engine's own, hung alone so it can fall; he is alive and toasting until it lands. The cannon throws its victims (`throws` and `fan` in `data/day.json`: the sim moves them), and soot covers them and Ortiz, who stood nearest.
- **Heads turn.** People nearby flinch, look for a few seconds and carry on (`REACT` in falls.js). Drawing only: nobody is alarmed.

- Soot is grey dust in patches; skin and eyes always stay the person's own (`ASH` in `src/render/ash.js`, held by `tests/soot.test.mjs`).
- The accidents' own effects are in `src/render/accident_fx.js` and `falls_fx.js`, all functions of the accident's age; a shot may hide things in a room (`hide`) and passers-by near the lens (`clear`).

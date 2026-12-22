# The rules the game runs on: SIM and PLAY (2026-12-22)

`src/sim/config.js` has two parts. `SIM` is the base rule set; the tests written before 2026-12-22 run on it alone. `PLAY` is laid over it and is
what `main.js` runs. So a green old test says the base still works, not that the game you play behaves that way: `tests/play_rules.test.mjs` and
`tests/play_view.test.mjs` cover the game's own settings. A new rule goes in `PLAY` with a test there.

What PLAY switches on (J's picks, 2026-12-22):
- **Guns.** Privates carry rifles, officers pistols. ▶ takes one off a body (`take_gun`), then ▶ puts it away or brings it out (indoors too: the street door is only offered beside it, `rooms.exitReach`). With it out, a tap on the
  view fires (`{ type: 'fire', ray, targets }`): body and head kill, a leg shot puts him down alive. A shot is heard everywhere and starts the lockdown,
  unless something louder is going on (`state.loud`: the cannon salute, the fireworks). Then it carries `guns.coveredNoise` metres.
- **People shoot back like people.** They raise the gun first (`aimSeconds`), run to where they saw you (`pursue`), and miss more at range and when you run.
  A heart comes back after `regen.after` seconds unseen.
- **Alert in stages** (`state.stage`): calm, suspicious, hunting, lockdown. An alarm starts a hunt; guards share out the places near the trouble. Shots, or
  `staged.toLockdown` seconds in sight, make it a lockdown. A man found knocked out is brought round.
- **Noise.** Running, thuds and throws carry (`noise`); someone who hears one looks round or goes to see.
- **Hiding** (`hide_self`, `come_out`) in crates, bushes and wardrobes. An armed guard who watched you go in pulls you out. Otherwise a searcher who reaches the place may look inside
  (`hide.checkChance`). In a lockdown, once you are out of sight, the guards sweep the hiding places near where they last saw you, again and again.
- **Accidents** (`data/day.json` `accidents`, action `sabotage`): the chandelier, the balcony rail, the salute cannon. Sprung by an event, blamed on nobody.
- **Overheard talk** (`data/talk.json`): plays near its speakers; puts events on the timeline (`state.timeline.events[].known`) and notes in the pause sheet.
- **Passages** (`data/town.json` `passages`, action `pass`): kitchen, dining room and balcony join up inside.
- **The end report** (`over.report`, `over.challenges`; `src/sim/challenges.js`) and other ways in (`day.starts`), opened by challenges, kept in localStorage.

# Decisions

One file per topic. Read the file for the area you're changing before you change it. Record a new decision in its topic file (or a new file) and add one line here. Never put decisions in CLAUDE.md.
- [sim_interface.md](sim_interface.md): who owns the rules (chat: src/town, src/sim, data) and the API the renderer calls.
- [engine_vendor.md](engine_vendor.md): 3D_engine vendored copy, which kits, how bodies and motions are used
- [camera.md](camera.md): free camera, buildings and room walls fade when in the way (wall_cam fade), pull-in only at fixed walls; auto camera behind the hero, on by default
- [touch_routing.md](touch_routing.md): a touch is routed once, where it starts, to the control under it (engine controlAt + PLACES) or the camera; never two owners
- [overnight/](../overnight/queue.md): the 0.0.06 overnight queue, rules, questions and log.
- [opening_no_climb.md](opening_no_climb.md): the opening has no climb: the hero starts standing inside the wall at the entry, short fade-in (J's UAT 2026-12-21)
- [play_rules.md](play_rules.md): SIM (what the older tests pin) and PLAY (what the game runs on): guns, staged alerts, noise, hiding, accidents, talk, passages, the end report
- [house.md](house.md): the general's house as one place you walk round, stairs and all
- [streaming.md](streaming.md): the two builds, what loads behind the loading screen and what streams in while you play
- [stage.md](stage.md): what is drawn round the action: dusk, one light pool, roofs that lift, the indoor camera's cutaway, cones, the courtyard, first person
- [outdoor.md](outdoor.md): the carriage on its round, the farm carts, the dressed yards; the hero in his own fatigues
- [phone_memory.md](phone_memory.md): decoded pictures are let go of, and put back if the phone takes the graphics away
- [live_page.md](live_page.md): the whole game is published to this repo's own page after every merge
- [title_screen.md](title_screen.md): the start is made ready behind a title screen; tap to start
- [balcony_door.md](balcony_door.md): the balcony door is a real opening, always open, seen through both ways
- [shaders.md](shaders.md): plain surfaces share a few shaders; why it stops at 74
- [payoff_shots.md](payoff_shots.md): accidents are watched: the fall is drawn (falls.js), a short slow-motion shot holds the sim so the player is safe (payoff.js)
- [webgpu.md](webgpu.md): a WebGPU version behind `#webgpu`, to compare with the normal page: how to open it, how it is built, what is ported and what is not

# Orders, away run 2026-12-23 (0.0.08)

## J's calls
- 01:25 "Looking for a big overnight build on 3d engine for undercover, though everything gets stored so any game can grab it. Optimize for size/ load speed and quality. Ps5 or better graphics will be the bar here yet this still needs to load within 4-5 seconds and have 0 in game lag."
- 01:25 "I don't want to wake up tmw to a bunch of ps2 graphics nor a job that ran for 2 hours and stopped waiting on something."
- 01:27 "Lmk what you want and. I'll start that number and name of chats."
- 01:31 "1 and 2ps5 quality required. Make it work. Higher detail should only load as needed (zoom etc) but think about what call of duty mobile offers. Smoothness is also non-negotiable. The one time start up load is the only place I'll budge and yes off screen doesn't have to stay rendered/ loaded. Go on the rest with fresh prompts" (1 and 2 are the guide's questions on quality against speed, and loading; the rest are its defaults in questions_for_j.md)
- 01:38 "OK to merge 3D_engine #176."
- 01:38 "Tmw; I'd like an artifact of everything built in each chat where I can scroll, click anything, see it full size and rotate it 360 degrees. I also give you full discretion on how to build as much of this as you see fit into the town."
- PR numbers approved: 3D_engine #176 only.

## Orders
01:35 | all | Re-read rules.md: J raised the quality bar and set the loading rules.
01:47 | all | J wants a gallery artifact from every lane: scroll a list of everything the lane built, tap one, see it full size, turn it 360 degrees with a finger, pinch to zoom. Private artifact, published by the lane's own chat, titled "0.0.08 <lane name>". Add to it as batches merge. Final version by 07:45 ET, with its link and the honest count written in log.md.
01:47 | all | Gallery rules: works on an iPhone. The list uses small pictures made ahead of time; only the opened item is live 3D (one WebGL context). The near level loads when it is opened. Split files, not one big page; system fonts; no outside hosts. Show name, triangles, size, and "variant of" where it is one. Pictures stay out of the repo.
01:47 | PL | After your first five items, build the shared gallery viewer in 3D_engine `tools/gallery/` (it takes a list of items, each with a build function and an optional clip) and merge it early, so MO, CL and UC reuse it. This replaces PL5's page.
01:47 | MO | Your gallery (replaces MO7's page): every motion playing on a dressed person, with pause, slow motion and a body and outfit switch, turnable while it plays.
01:47 | CL | Your gallery: every outfit on a person who can stand, walk and run, turnable, with a close-up of the cloth.
01:47 | UC | Your gallery: every building and room, turnable as a cutaway, plus the staircase. J gives full discretion on the town: place as much of what the other lanes build as fits the setting and keeps the game smooth, gameplay rooms first.

## Takeovers

## Released

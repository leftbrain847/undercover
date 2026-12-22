# Rules for the away run (Undercover 0.0.07)

Load the away-run skill. J is back at 9:00 ET on 2026-12-22.

- One chat runs this: it is the guide and the only builder for both lanes (J asked for no new chats).
- Engine first: read 3D_engine's `docs/CATALOG.md`, use or modify what is there, and build missing 3D pieces in the engine's own file structure with a CATALOG line. Story, rules and scoring stay in Undercover.
- Never edit `vendor/3d_engine` by hand; never touch `snapshots/`.
- Existing tests keep their expectations. A change J asked for that needs an old expectation changed goes in its own PR, held for J by number; work that needs it is stacked on top.
- CI is never re-run to get green.
- Phone first, system fonts only, every setting in a config object.
- Decisions taken for J go in `questions_for_j.md`; merges in `log.md`.

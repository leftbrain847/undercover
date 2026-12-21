# Touch routing

Each touch is routed once, where it starts, with 3D_engine's `controlAt` over every on-screen control (pad, stick, camera
button, pause), each registered in `PLACES` (`src/render/touch_route.js`: id + `radiusPx`). A touch that starts on a control goes
only to that control for its whole life; only a touch that starts on no control goes to the camera view. Never two owners.
Flicks therefore start on the pad (they were "anywhere off the stick" before). The pad, its arm words, the side swap and
the camera slot are the engine's (`vendor/3d_engine/flick_pad.js`, `pad_draw.js`, `control_places.js`); `src/render/flick_pad.js`
is only Undercover's arms and words. Tests: `tests/touch_routing.test.mjs`.

## The pad owns its corner (J, 2026-12-21, option A)
Tackles missed because a flick only counted if it started within ~58 px of the pad centre; flicks starting just outside went to the camera. The pad now owns its whole corner zone: from the bottom edge up to just below the camera button, and from the pad's side edge to the screen's horizontal midline (`PAD_ZONE`, `padZone()` in `src/render/touch_route.js`; the side swap mirrors it because it follows the pad). The stick, camera button and pause keep their own footprints and win where they overlap. A touch that starts anywhere else still goes to the camera. Engine question: the zone shape may belong in `control_places.js`; for now it is the game's config.

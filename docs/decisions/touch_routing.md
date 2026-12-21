# Touch routing

Each touch is routed once, where it starts, with 3D_engine's `controlAt` over every on-screen control (pad, stick, camera
button, pause), each registered in `PLACES` (`src/render/touch_route.js`: id + `radiusPx`). A touch that starts on a control goes
only to that control for its whole life; only a touch that starts on no control goes to the camera view. Never two owners.
Flicks therefore start on the pad (they were "anywhere off the stick" before). The pad, its arm words, the side swap and
the camera slot are the engine's (`vendor/3d_engine/flick_pad.js`, `pad_draw.js`, `control_places.js`); `src/render/flick_pad.js`
is only Undercover's arms and words. Tests: `tests/touch_routing.test.mjs`.

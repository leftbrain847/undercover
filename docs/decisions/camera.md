# Camera (2026-12-21)

- **Free camera, see-through buildings.** The camera may turn to any angle, outdoors and in rooms. Any building, walls and roof, that lies between the camera and the hero's head fades to 0.18 opacity, eased, held 0.2 s after it leaves the line. Buildings not in the way stay solid. In rooms each wall (back, left, right, low front) fades on its own. The rules live in `src/render/see_through.js`, built on 3D_engine `wall_cam.js` (#128) in 'fade' mode: `wallsCrossed`, `wallCutHold`, `wallCamTargets`, `easeWalls`, `pullInStep`.
  - Each building with a footprint is its own mesh (`town3d.js` `info.buildings`), so it can fade alone. That costs about one draw call per building.
  - wall_cam's line rule, which drops a whole collinear wall line, is not used for buildings. Row buildings that touch would all fade together; the capsule test keeps it to the buildings actually in the way.
- **Pull-in only at walls that can't fade.** These are the perimeter and the retaining wall. The old building clamp (`cameraClamp`) is no longer used by the renderer.
- Test: `tests/see_through.test.mjs` orbits a full turn next to City Hall and in the narrowest street. Every building that the sight line passes through (an independent box test) is fading on every frame, and the camera is never pulled in by a building.
- **Auto camera, on by default.** While the hero moves and nobody is turning the camera, the camera eases round behind the hero's facing (`autoYaw` in `controls.js`, about 1.5 s to settle from 90°). It never snaps. A manual turn, by drag or the J/L keys, holds it off for 3 s. While the hero runs at the camera (more than about 127° off), it holds still, so backing up never swings it round. There is an on/off switch in the pause sheet's camera settings, saved per device (`localStorage` `undercover.autoCam`).

## Auto camera is the engine's v2 (2026-12-21)
`vendor/3d_engine/auto_cam.js` drives the yaw: it follows the street the hero walks (`roadAxes(town.plan)`, engine frame, so
the game adds `town.off`), pulls back with speed, snaps 90 degrees on a quick swipe at a crossroads (the swipe is the touch
router's camera-view touch, `touch_route.js`) and leans toward `state.focus`. Off the streets (a square, a yard) the old
ease-behind-his-facing (`autoYaw`) still applies. Rooms keep the engine's fixed fit.

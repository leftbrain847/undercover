# Camera (2026-12-21)

- **Free camera, see-through buildings.** The camera may turn to any angle, outdoors and in rooms. Any building, walls and roof, that lies between the camera and the hero's head fades to 0.18 opacity, eased, held 0.2 s after it leaves the line. Buildings not in the way stay solid. In rooms each wall (back, left, right, low front) fades on its own. The rules live in `src/render/see_through.js`, built on 3D_engine `wall_cam.js` (#128) in 'fade' mode: `wallsCrossed`, `wallCutHold`, `wallCamTargets`, `easeWalls`, `pullInStep`.
  - Each building with a footprint is its own mesh (`town3d.js` `info.buildings`), so it can fade alone. That costs about one draw call per building.
  - wall_cam's line rule, which drops a whole collinear wall line, is not used for buildings. Row buildings that touch would all fade together; the capsule test keeps it to the buildings actually in the way.
- **Pull-in only at walls that can't fade.** These are the perimeter and the retaining wall. The old building clamp (`cameraClamp`) is no longer used by the renderer.
- Test: `tests/see_through.test.mjs` orbits a full turn next to City Hall and in the narrowest street. Every building that the sight line passes through (an independent box test) is fading on every frame, and the camera is never pulled in by a building.

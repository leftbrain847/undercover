// Every renderer setting in one place.
export const RENDER = {
  maxPixelRatio: 2,
  fov: 55,
  near: 0.1,
  far: 600,
  sky: 0xe9c79a,
  interiorBg: 0x2a1d14,
  fog: { color: 0xe9c79a, near: 90, far: 320 },
  sun: { color: 0xfff1d6, intensity: 2.2, pos: [60, 90, 40] },
  hemi: { sky: 0xffe8c4, ground: 0x6b4a2e, intensity: 1.1 },
  ground: 0xc9a46c,
  seed: 1920,
};

// Undercover's camera Adjust ranges (J, 2026-12-21), handed to the engine's cameraViewsConfig({ ranges }) (3D_engine
// camera_views.js, #142). The game owns these, whatever the starting camera: they are offsets from the picked camera,
// so Shoulder, Raised and Overhead all use the same ranges, and the sliders show the whole range.
export const CAMERA_RANGES = {
  zoom: [0.5, 2.5], // x the preset's distance from the look point
  heightM: [-1.5, 12], // metres added to the camera's height
  subjectPct: [20, 80, 33], // the player's place on screen, % of the height up from the bottom: min, max, default
};

// The exit marker (J, 2026-12-21): where you started and where you slip away, `state.entry` from the sim. A glowing ring
// on the ground and a soft beam, drawn in the 3D view; the minimap marks the same spot (minimap.js).
export const EXIT_MARKER = {
  color: 0x7fd16a, ringInner: 1.1, ringOuter: 1.5, ringY: 0.06, // metres; the ring lies on the ground
  beam: { radius: 0.07, height: 6, opacity: 0.6 }, // a thin pole of light above the ring (a wide beam tinted the whole screen when the camera sat close)
  gem: { radius: 0.4, y: 6.4, spinHz: 0.25, opacity: 0.85 }, // a diamond floating on top, seen over roofs and walls
  fade: { near: 5, far: 10 }, // m from the camera: the pole and diamond fade out as the camera closes in (at the start you stand in it)
  pulse: { hz: 0.7, amount: 0.35 }, // the glow breathes by this fraction of its opacity
  ringOpacity: 0.85,
};

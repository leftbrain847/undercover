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

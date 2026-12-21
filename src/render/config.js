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

// Undercover's camera Adjust ranges (J, 2026-12-21). The game owns these, whatever the starting camera: they are offsets
// from the picked camera (3D_engine camera_views.js), so Shoulder, Raised and Overhead all use the same ranges.
// sliderFraction 1: the sliders show the whole range (the engine's default shows only the first third).
export const CAMERA_RANGES = {
  zoom: { min: 0.5, max: 2.5, step: 0.01 }, // x the preset's distance from the look point
  height: { min: -1.5, max: 12, step: 0.5 }, // metres added to the camera's height
  subject: { min: 20, max: 80, step: 1, default: 33 }, // the player's place on screen, % of the height up from the bottom
  sliderFraction: 1,
};

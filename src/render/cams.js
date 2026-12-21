// The camera views config for Undercover: the engine's camera_views.js with this game's presets and ranges.
import { cameraViewsConfig } from '../../vendor/3d_engine/camera_views.js';
import { CONTROLS } from './controls.js';
import { CAMERA_RANGES } from './config.js';

export function undercoverCams() {
  return cameraViewsConfig({ id: 'undercover', presets: CONTROLS.camLabels, subjectLabel: CONTROLS.subjectLabel, ranges: CAMERA_RANGES });
}

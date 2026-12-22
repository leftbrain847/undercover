// The flick pad is 3D_engine's (flick_pad.js: layout and the side swap, gestures, targeting, arm words, the camera slot).
// This file is only Undercover's part: which arms exist, the action types each can do, and the words. The old local pad
// (its own layout, gesture and targeting code) was replaced by the engine's (E3 adoption). Names kept so callers read the same.
import * as E from '../../vendor/3d_engine/flick_pad.js';

export const PAD = E.FLICK_PAD;
export const STICK = E.PAD_STICK_LOOK;
export const LAYOUT = E.PAD_LAYOUT;

/** The four arms: the word shown when it fires, the sim action types it can do (first match wins). */
// ▶: a gun in your hands goes away before you rig, hide or open an inner door; a street door you can take with it drawn
export const PAD_ARMS = E.padArms([
  { arm: 'up', label: 'Tackle', types: ['knockout', 'eliminate'] },
  // J (2026-12-20): down engages: an item (pick up a bottle, pour) or a body (drag); down again releases what you drag
  { arm: 'down', label: 'Engage', types: ['hide_body', 'drop', 'use_item', 'pick_up', 'drag'] },
  { arm: 'left', label: 'Take outfit', types: ['dress_comrade', 'take_outfit'] },
  { arm: 'right', label: 'Use', types: ['free', 'exfil', 'take_gun', 'come_out', 'exit', 'enter', 'holster', 'sabotage', 'pass', 'hide_self', 'vault', 'draw'] },
]);

/** The word that flashes over the pad when an entry fires (the arm's own word if none). */
export const FIRE_WORDS = { knockout: 'Tackle', eliminate: 'Tackle', drag: 'Drag', drop: 'Drop', hide_body: 'Hide', pick_up: 'Pick up', use_item: 'Use', take_outfit: 'Take outfit', dress_comrade: 'Dress comrade', free: 'Free', exfil: 'Escape', enter: 'Go in', exit: 'Go out', vault: 'Climb', take_gun: 'Take gun', holster: 'Gun away', draw: 'Draw gun', hide_self: 'Hide', come_out: 'Come out', sabotage: 'Rig it', pass: 'Go through' };

export const armWords = (targets) => E.armWords(targets, PAD_ARMS, FIRE_WORDS);
export const fireWord = (entry, arm) => E.fireWord(entry, arm, PAD_ARMS, FIRE_WORDS);
export const armTargets = (nearby, player, people, where = null, C = PAD) => E.armTargets(nearby, player, people, where, PAD_ARMS, C);
export const controlSpots = (w, h, side = E.DEFAULT_CONTROLS_SIDE) => E.controlSpots(w, h, LAYOUT, side, PAD);
export const { classifyFlick, inFront, aimCost, padLitAt, padWordAt, sideWords, loadControlsSide, saveControlsSide, controlsSideKey, CONTROLS_SIDES, DEFAULT_CONTROLS_SIDE, padStickValue, padKnob, stickCue } = E;
export const isDown = E.personDown;
export const SIDE_GAME_ID = 'undercover';
/** Which side the stick starts on for someone who has never chosen (the pause sheet's switch is remembered). */
export const START_SIDE = 'stickLeft';

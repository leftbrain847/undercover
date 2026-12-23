// An outfit's clothes by its key, the same on the page and in the clothes worker (gear.worker.js). No assets, no DOM.
import { tailoredOutfit } from '../../vendor/3d_engine/tailored.js';
import { underwearOutfit } from '../../vendor/3d_engine/underwear.js';
import { casualOutfit } from '../../vendor/3d_engine/casual_outfit.js';
import { uniforms } from '../../vendor/3d_engine/kits/1924/uniforms.js';
import { staff } from '../../vendor/3d_engine/kits/1924/staff.js';
import { TOWNSFOLK } from './townsfolk.js';
import { engineOutfitOf } from './uniform_map.js';

export const UNDERWEAR = 'underwear'; // the sim's outfit key for a stripped body (drawn in the engine's underwear)
export const BODY = { kind: 'character', values: {} }; // everyone's body shape, for now: one shape, so its clothes are fitted once

const made = new Map();
/** The engine outfit for a sim outfit key, or null when the engine has none (a stand-in is drawn). */
export function outfitOf(key) {
  if (!made.has(key)) {
    const o = TOWNSFOLK.looks[key] || key === UNDERWEAR ? null : engineOutfitOf(key, { uniforms, staff });
    made.set(key, TOWNSFOLK.looks[key] ? casualOutfit(TOWNSFOLK.looks[key]) : key === UNDERWEAR ? underwearOutfit() : o ? tailoredOutfit(o.cut, { colors: o.colors, rank: o.rank }) : null);
  }
  return made.get(key);
}

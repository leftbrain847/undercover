// Registers 3D_engine's 1924 kit (colours, props as town object kinds, building and interior kinds) plus the game's own
// object kinds, once. Every module that plans or builds the town calls ensureEngine() first.
import { useKit, registerObjectKinds } from '../../vendor/3d_engine/content.js';
import { kit1924 } from '../../vendor/3d_engine/kits/1924/index.js';
import { TOWN_OPTIONS } from '../../vendor/3d_engine/specs.js';
import { OBJECTS } from './objects.js';

let done = false;
export function ensureEngine() {
  if (done) return;
  useKit(kit1924);
  // the game's own object kinds: a crate big enough to hide a body in (the engine's stash_crate is 0.8 m)
  registerObjectKinds(Object.fromEntries(Object.entries(OBJECTS.custom).map(([k, v]) => [k, { footprint: v.footprint, height: v.height, solid: v.solid }])));
  // TEMPORARY SHIM until 3D_engine PR #162 (lot use 'open': walkable flat ground, no dressing) is merged and re-vendored: the engine's
  // option lists are config objects, so the game adds the use itself. Without a dressing branch the engine draws an unknown open use as
  // flat ground and blocks nothing. Delete this block when the vendored engine has 'open'.
  for (const k of ['uses', 'open_uses', 'walkable_uses']) if (!TOWN_OPTIONS[k].includes('open')) TOWN_OPTIONS[k].push('open');
  done = true;
}

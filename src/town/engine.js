// Registers 3D_engine's 1924 kit (colours, props as town object kinds, building and interior kinds) plus the game's own
// object kinds, once. Every module that plans or builds the town calls ensureEngine() first.
import { useKit, registerObjectKinds } from '../../vendor/3d_engine/content.js';
import { kit1924 } from '../../vendor/3d_engine/kits/1924/index.js';
import { OBJECTS } from './objects.js';

let done = false;
export function ensureEngine() {
  if (done) return;
  useKit(kit1924);
  // the game's own object kinds: a crate big enough to hide a body in (the engine's stash_crate is 0.8 m)
  registerObjectKinds(Object.fromEntries(Object.entries(OBJECTS.custom).map(([k, v]) => [k, { footprint: v.footprint, height: v.height, solid: v.solid }])));
  done = true;
}

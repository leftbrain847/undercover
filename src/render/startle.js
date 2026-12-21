// A startled face on someone who has just turned suspicious (3D_engine expressions: setExpression on a close figure).
export const STARTLE = {
  at: 0.5,       // suspicion that starts the look (the sim's "wary" line)
  full: 1,       // suspicion at which it is at full strength
  look: 'surprised',
  step: 0.1,     // weights change in steps this big, so the face is not rebuilt every frame
};

/** Face weights for a suspicion value: null when calm, else { look: strength } in steps. Pure. */
export function startleFace(suspicion, S = STARTLE) {
  const s = suspicion ?? 0;
  if (!(s >= S.at)) return null;
  const k = Math.min(1, (s - S.at) / Math.max(1e-6, S.full - S.at));
  const q = Math.round((0.4 + 0.6 * k) / S.step) * S.step;
  return { [S.look]: +q.toFixed(2) };
}

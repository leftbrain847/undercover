// Drawing the flick pad and the stick: 3D_engine's pad_draw.js, with Undercover's arms and the flow warmth (the pad's lit
// colours shift warmer with the flow count, flow.js). Used by the game overlay and the pause sheet's card.
import { drawPad as drawEnginePad, drawStick as drawEngineStick } from '../../vendor/3d_engine/pad_draw.js';
import { PAD, PAD_ARMS, STICK } from './flick_pad.js';
import { FLOW, warmColor } from './flow.js';

/** The pad at `centre`. warm 0..1: the lit arm's colours a touch warmer with the flow count. */
export function drawPad(x, centre, { warm = 0, ...opts } = {}, c = PAD) {
  const W = warm > 0 ? { ...c, colors: { ...c.colors, lit: warmColor(FLOW.lit.base, FLOW.lit.warm, warm), glow: warmColor(FLOW.glow.base, FLOW.glow.warm, warm, FLOW.glow.alpha), streak: warmColor(FLOW.streak.base, FLOW.streak.warm, warm) } } : c;
  drawEnginePad(x, centre, { arms: PAD_ARMS, ...opts }, W);
}
export function drawStick(x, centre, knob, opts = {}, s = STICK, c = PAD) { drawEngineStick(x, centre, knob, opts, s, c); }

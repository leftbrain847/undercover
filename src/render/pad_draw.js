// Drawing the flick pad and the stick on a 2D canvas, as football_game's HUD draws them (glass: a tint top to bottom, a
// fine grain, a glare band, a shaded lower edge and a lit rim). Used by the game overlay and the pause sheet's card,
// so the card shows exactly what the game shows.
import { PAD, PAD_ARMS, STICK } from './flick_pad.js';
import { FLOW, warmColor } from './flow.js';

let grain; // a fine grain tile (a fixed hash, made once)
function grainOf(x, alpha) {
  if (grain !== undefined) return grain;
  const t = document.createElement('canvas'); t.width = t.height = 64;
  const g = t.getContext('2d'); if (!g) return (grain = null);
  const img = g.createImageData(64, 64);
  for (let i = 0; i < 64 * 64; i++) { const h = Math.imul(i ^ 0x9e3779b9, 0x85ebca6b) >>> 0; img.data[i * 4] = img.data[i * 4 + 1] = img.data[i * 4 + 2] = 255; img.data[i * 4 + 3] = Math.round(((h >>> 16) & 255) * alpha); }
  g.putImageData(img, 0, 0);
  return (grain = x.createPattern(t, 'repeat'));
}

function glass(x, trace, L, tint, c = PAD) {
  const C = c.colors;
  trace();
  const body = x.createLinearGradient(0, -L, 0, L); body.addColorStop(0, tint.top); body.addColorStop(1, tint.bottom);
  x.fillStyle = body; x.fill();
  x.save(); x.clip();
  const gr = grainOf(x, c.grainAlpha); if (gr) { x.fillStyle = gr; x.fillRect(-L, -L, 2 * L, 2 * L); }
  const glare = x.createLinearGradient(-L, -L, L * 0.2, L * 0.2);
  glare.addColorStop(0, 'rgba(255,255,255,0)'); glare.addColorStop(0.42, C.glare); glare.addColorStop(0.55, 'rgba(255,255,255,0.04)'); glare.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = glare; x.fillRect(-L * 1.5, -L * 1.5, 3 * L, 3 * L);
  const shade = x.createLinearGradient(0, 0, 0, L); shade.addColorStop(0, 'rgba(0,0,0,0)'); shade.addColorStop(1, C.edgeShade);
  x.fillStyle = shade; x.fillRect(-L * 1.5, 0, 3 * L, 1.5 * L);
  x.restore();
  trace(); x.lineWidth = 1; x.strokeStyle = tint.rim; x.stroke();
}

function crossPath(x, L, B, r) {
  const pts = [[-B, -L], [B, -L], [B, -B], [L, -B], [L, B], [B, B], [B, L], [-B, L], [-B, B], [-L, B], [-L, -B], [-B, -B]];
  const outer = new Set([0, 1, 3, 4, 6, 7, 9, 10]), n = pts.length;
  x.beginPath();
  x.moveTo((pts[n - 1][0] + pts[0][0]) / 2, (pts[n - 1][1] + pts[0][1]) / 2);
  for (let i = 0; i < n; i++) { const [px, py] = pts[i], [nx, ny] = pts[(i + 1) % n]; x.arcTo(px, py, (px + nx) / 2, (py + ny) / 2, outer.has(i) ? r : r * 0.6); }
  x.closePath();
}

/**
 * The pad at centre. ready: { up, down, left, right } truthy where the arm can act (others dim). lit: { arm, t } the arm
 * just fired (warm 0..1 shifts its colours a touch warmer with the flow count); word: its word to show over the pad (or null). words: { arm: word } drawn small inside those arms. labels: draw every arm's word beside it (the pause card).
 */
export function drawPad(x, centre, { ready = {}, lit = null, word = null, labels = false, words = null, alpha = 1, warm = 0 } = {}, c = PAD) {
  const C = c.colors, L = c.outerR + 4, B = c.barHalfW, W = warm > 0 ? { lit: warmColor(FLOW.lit.base, FLOW.lit.warm, warm), glow: warmColor(FLOW.glow.base, FLOW.glow.warm, warm, FLOW.glow.alpha), streak: warmColor(FLOW.streak.base, FLOW.streak.warm, warm) } : null, any = PAD_ARMS.some((a) => ready[a.arm]);
  x.save(); x.translate(centre.x, centre.y);
  x.globalAlpha = alpha * (any || lit ? 1 : c.dimAlpha);
  glass(x, () => crossPath(x, L, B, c.cornerPx), L, { top: C.glassTop, bottom: C.glassBottom, rim: C.rim }, c);
  x.lineCap = 'round'; x.lineJoin = 'round';
  const chevron = (tx, ty, ang, size) => { x.beginPath(); x.moveTo(tx - size * Math.cos(ang - 0.8), ty - size * Math.sin(ang - 0.8)); x.lineTo(tx, ty); x.lineTo(tx - size * Math.cos(ang + 0.8), ty - size * Math.sin(ang + 0.8)); x.stroke(); };
  const fired = lit && PAD_ARMS.find((a) => a.arm === lit.arm);
  if (fired) {
    const ang = Math.atan2(fired.to[1] - fired.from[1], fired.to[0] - fired.from[0]), fade = Math.max(0, 1 - lit.t), end = L + c.streakPx, root = B * 0.4;
    const ux = Math.cos(ang), uy = Math.sin(ang), px = -uy, py = ux, w0 = c.streakWidthPx / 2;
    const g = x.createLinearGradient(ux * root, uy * root, ux * end, uy * end); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(0.35, W?.streak ?? C.streak); g.addColorStop(1, 'rgba(0,0,0,0)');
    x.save(); x.globalAlpha *= fade; x.fillStyle = g; x.shadowColor = W?.glow ?? C.glow; x.shadowBlur = c.litGlowPx;
    x.beginPath(); x.moveTo(ux * root + px * w0, uy * root + py * w0); x.lineTo(ux * end, uy * end); x.lineTo(ux * root - px * w0, uy * root - py * w0); x.closePath(); x.fill(); x.restore();
  }
  for (const a of PAD_ARMS) {
    const on = lit?.arm === a.arm;
    x.save();
    if (!on && !ready[a.arm] && any) x.globalAlpha *= c.dimAlpha; // this arm has nothing to do
    x.strokeStyle = on ? (W?.lit ?? C.lit) : C.short; x.lineWidth = on ? 3.5 : 2; x.shadowColor = on ? (W?.glow ?? C.glow) : C.shadow; x.shadowBlur = on ? c.litGlowPx : 2;
    const ang = Math.atan2(a.to[1] - a.from[1], a.to[0] - a.from[0]);
    chevron(a.to[0], a.to[1], ang, c.chevronPx * (on ? c.litScale : 1));
    x.restore();
    if (words?.[a.arm]) { // small, inside the arm past its chevron; a two-word label stacks
      x.save(); x.fillStyle = C.text; x.font = c.armFont; x.shadowColor = C.shadow; x.shadowBlur = 2; x.textAlign = 'center'; x.textBaseline = 'middle';
      const ux = Math.cos(ang), uy = Math.sin(ang), lines = words[a.arm].split(' '), h = c.armLinePx;
      lines.forEach((t, i) => x.fillText(t, ux * c.armWordAt, uy * c.armWordAt + (i - (lines.length - 1) / 2) * h));
      x.restore();
    }
    if (labels) {
      x.save(); x.fillStyle = C.text; x.font = c.font; x.shadowColor = C.shadow; x.shadowBlur = 3; x.textBaseline = 'middle';
      const ux = Math.cos(ang), uy = Math.sin(ang), d = L + 10;
      x.textAlign = ux > 0.5 ? 'left' : ux < -0.5 ? 'right' : 'center';
      x.fillText(a.label, ux * d, uy * (d + 2)); x.restore();
    }
  }
  if (word) { x.shadowColor = C.shadow; x.shadowBlur = 4; x.fillStyle = C.text; x.font = c.font; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(word, 0, -L - 14); }
  x.restore();
}

/** The steering stick at centre: a glass disc, a lighter glass knob (knob: {x, y} px from centre while held, or null). */
export function drawStick(x, centre, knob, { label = null, alpha = 1 } = {}, s = STICK, c = PAD) {
  const R = s.radiusPx, C = c.colors;
  x.save(); x.translate(centre.x, centre.y); x.globalAlpha = alpha;
  const disc = (r) => () => { x.beginPath(); x.arc(0, 0, r, 0, Math.PI * 2); };
  glass(x, disc(R), R, { top: C.glassTop, bottom: C.glassBottom, rim: C.rim }, c);
  x.save(); if (knob) x.translate(knob.x, knob.y);
  glass(x, disc(s.knobR), s.knobR, knob ? s.knobHeld : s.knob, c);
  x.restore();
  if (label) { x.fillStyle = C.text; x.font = c.font; x.textAlign = 'center'; x.shadowColor = C.shadow; x.shadowBlur = 3; x.fillText(label, 0, R + 16); }
  x.restore();
}

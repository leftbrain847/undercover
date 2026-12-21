// Flow feedback (J's #22): a run of clean actions, unseen, in quick succession is "flow". The sim counts them (state.flow,
// a number or { count }); the page makes it felt, quietly: the pad arm that just fired glows a touch warmer, and a soft
// tone rises a little with each step. No combo text, no multiplier. Pure helpers plus a small WebAudio blip.
export const FLOW = {
  maxCount: 6, // the count where the warmth and pitch stop rising
  warmMax: 0.45, // the most the lit arm shifts toward warm: "a touch"
  // the lit arm's colours, plain then warm: [r, g, b]
  lit: { base: [255, 255, 255], warm: [255, 214, 150] },
  glow: { base: [245, 198, 68], warm: [255, 150, 40], alpha: 0.9 },
  streak: { base: [245, 198, 68], warm: [255, 160, 50] },
  sound: { baseHz: 330, stepSemitones: 2, durationS: 0.22, attackS: 0.012, gain: 0.035, wave: 'sine' },
};

/** The sim's flow count from a state: state.flow (number or { count }), else state.stats.flow, else 0. Pure. */
export function flowCount(s) {
  const f = s?.flow ?? s?.stats?.flow;
  const n = typeof f === 'number' ? f : f?.count;
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
}
/** 0..warmMax: how warm the lit arm is for a flow count. Pure. */
export function flowWarmth(count, C = FLOW) { return Math.min(1, Math.max(0, count) / C.maxCount) * C.warmMax; }
/** The tone's frequency for a flow count: baseHz at 1, a step higher each action up to maxCount. Pure. */
export function flowFreq(count, C = FLOW) { const k = Math.min(C.maxCount, Math.max(1, count)) - 1; return C.sound.baseHz * 2 ** ((k * C.sound.stepSemitones) / 12); }
/** A colour between two [r, g, b] by t (0..1), as a CSS string. Pure. */
export function warmColor(from, to, t, alpha = 1) {
  const c = from.map((v, i) => Math.round(v + (to[i] - v) * Math.min(1, Math.max(0, t))));
  return alpha === 1 ? `rgb(${c.join(',')})` : `rgba(${c.join(',')},${alpha})`;
}

/** The rising tone: call onFlow(count) every frame; it sounds once each time the count goes up. makeCtx is injectable for tests. */
export function createFlowSound(makeCtx = () => new (globalThis.AudioContext || globalThis.webkitAudioContext)(), C = FLOW) {
  let ctx = null, prev = 0, dead = false;
  return {
    onFlow(count) {
      const up = count > prev; prev = count;
      if (!up || dead) return false;
      try {
        ctx ??= makeCtx();
        if (ctx.state === 'suspended') ctx.resume?.();
        const t = ctx.currentTime, o = ctx.createOscillator(), g = ctx.createGain(), S = C.sound;
        o.type = S.wave; o.frequency.value = flowFreq(count, C);
        g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(S.gain, t + S.attackS); g.gain.exponentialRampToValueAtTime(0.0001, t + S.durationS);
        o.connect(g); g.connect(ctx.destination); o.start(t); o.stop(t + S.durationS + 0.02);
        return true;
      } catch { dead = true; return false; } // no audio on this device: stay silent
    },
  };
}

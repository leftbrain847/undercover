// One line that says how the game runs on this phone: which graphics it uses, how long the start took, and how long pictures take now. For comparing the page
// with and without #webgpu (docs/decisions/webgpu.md); it shows with #stats, and always with #webgpu. It covers no control and no message, and takes no touch.
export const SPEED_LINE = {
  show: ['stats', 'webgpu'], windowMs: 5000, everyMs: 500, // the last five seconds, written twice a second
  css: 'position:fixed;left:calc(env(safe-area-inset-left) + 8px);top:calc(env(safe-area-inset-top) + 132px);pointer-events:none;z-index:11;font:600 11px/1.35 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Helvetica,Arial,sans-serif;font-variant-numeric:tabular-nums;color:#fff;background:#0009;border-radius:6px;padding:3px 7px;white-space:pre',
};

/** Frame times of the last few seconds. Pure. */
export function createFrames(C = SPEED_LINE) {
  const list = []; let sum = 0; return {
    add(ms) { list.push(ms); sum += ms; while (list.length > 1 && sum - list[0] >= C.windowMs) sum -= list.shift(); },
    get n() { return list.length; }, average: () => (list.length ? sum / list.length : 0), worst: () => list.reduce((a, b) => Math.max(a, b), 0),
  };
}
/** What the line says. Pure. */
export const speedText = ({ name, start, average, worst, ratio }) => `${name} · start ${start == null ? '…' : `${(start / 1000).toFixed(1)} s`}\n${average ? `${average.toFixed(1)} ms a picture · worst ${worst.toFixed(0)} ms` : 'measuring'} · x${ratio}`;

/** hash: the address's; renderer: whichever draws. null when it is not asked for. */
export function createSpeedLine({ hash, renderer, parent, C = SPEED_LINE, doc = globalThis.document }) {
  const q = new URLSearchParams(String(hash).replace(/^#/, '')); if (!C.show.some((k) => q.has(k))) return null;
  const el = Object.assign(doc.createElement('div'), { id: 'speed-line' }), F = createFrames(C), name = renderer.isWebGPURenderer ? 'WebGPU' : 'WebGL2'; el.style.cssText = C.css; parent.appendChild(el); let start = null, next = 0;
  return {
    el, frames: F, /** the start is over: ms since the page was opened */ started(ms) { start ??= ms; },
    frame(ms, now) { F.add(ms); if (now < next) return; next = now + C.everyMs; el.textContent = speedText({ name, start, average: F.average(), worst: F.worst(), ratio: renderer.getPixelRatio() }); },
  };
}

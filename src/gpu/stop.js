// When WebGPU gives up under the game, the player gets a line of text and then the normal page, never a white screen. What happened is remembered for this
// browser tab (choose.js), so the page does not try again until the tab is closed.
import { CHOICE } from './choose.js';

export const STOP = {
  failures: 3, windowMs: 5000, // so many pictures or buffers that fail within this long: it is not coming back
  errors: 30, // so many complaints of the graphics driver within the same time
  readMs: 2200, text: 'WebGPU stopped on this device. Back to the normal version.',
  css: 'position:fixed;inset:0;z-index:99;display:flex;align-items:center;justify-content:center;text-align:center;padding:32px;background:#2a1d14;color:#f4ead2;font:600 17px/1.5 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Helvetica,Arial,sans-serif',
};

/** Counts what goes wrong and calls stop(why) once. fail: a picture or a buffer that could not be made; error: a complaint; lost: the graphics are gone. Pure. */
export function createGuard(stop, C = STOP, now = () => performance.now()) {
  let over = false; const lists = { fail: [], error: [] }, end = (why) => { if (!over) { over = true; stop(why); } };
  const count = (k, most) => (e) => { const l = lists[k], t = now(); l.push(t); while (t - l[0] > C.windowMs) l.shift(); if (l.length >= most) end(e?.message ?? String(e)); };
  return { fail: count('fail', C.failures), error: count('error', C.errors), lost: (why) => end(why), get over() { return over; } };
}

/** Say so, remember it, and start over. With no storage the switch comes out of the address instead, or the page would go round in circles. */
export function backToNormal(why, { win = globalThis, C = STOP } = {}) {
  console.warn('WebGPU stopped:', why); const doc = win.document, el = Object.assign(doc.createElement('div'), { id: 'webgpu-stopped', textContent: C.text }); el.style.cssText = C.css; doc.body.appendChild(el);
  let kept = false; try { win.sessionStorage.setItem(CHOICE.stopped, '1'); kept = win.sessionStorage.getItem(CHOICE.stopped) === '1'; } catch { /* no storage here */ }
  if (!kept) { const q = new URLSearchParams(win.location.hash.slice(1)); q.delete(CHOICE.key); win.history.replaceState(null, '', `${win.location.pathname}${win.location.search}#${q}`); }
  win.setTimeout(() => win.location.reload(), C.readMs);
}

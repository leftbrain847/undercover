// The WebGPU page's own start: a graphics device first, and only then the game. ready() throws if there is none, before anything of the game has run, so the
// page can still start the normal way (choose.js).
import { startRenderer } from './renderer.js';

/** A canvas that was asked for one kind of graphics never gives another: the normal page gets a fresh one. */
const fresh = (e) => { const c = document.getElementById('game'); c.replaceWith(c.cloneNode(false)); throw e; };

export async function ready() { await startRenderer(document.getElementById('game')).catch(fresh); return () => import('../render/main.js').catch(fresh); }

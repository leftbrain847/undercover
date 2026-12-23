// Which renderer the page starts with. The switch is `#webgpu` in the address (docs/decisions/webgpu.md); without it nothing here does anything but start the
// normal page. This file is written into the page itself (scripts/build.mjs), so it stays small and imports nothing.
export const CHOICE = { key: 'webgpu', stopped: 'undercover.webgpu_stopped', fell: 'WebGPU did not start, the normal page is used:' };

/** Did WebGPU give up in this browser tab before (stop.js)? */
export function stoppedBefore(store, C = CHOICE) { try { return store().getItem(C.stopped) === '1'; } catch { return false; } }

/** 'webgpu' | 'webgl': what the address and the browser allow, and what this tab has seen. Pure. */
export function pick(hash, gpu, stopped = false, C = CHOICE) { return !stopped && new URLSearchParams(String(hash).replace(/^#/, '')).has(C.key) && !!gpu ? 'webgpu' : 'webgl'; }

/** Start one of the two. load(file) imports a script; a WebGPU start that fails for any reason ends in the normal page. */
export async function start({ hash, gpu, stopped = false, main, second, load, warn = (...a) => console.warn(...a) }, C = CHOICE) {
  if (new URLSearchParams(String(hash).replace(/^#/, '')).has(C.key) && !gpu) warn(C.fell, 'this browser has no WebGPU');
  if (second && pick(hash, gpu, stopped, C) === 'webgpu') try { const boot = await load(second); const go = await boot.ready(); await go(); return 'webgpu'; } catch (e) { warn(C.fell, e); }
  await load(main); return 'webgl';
}

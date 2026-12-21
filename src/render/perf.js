// Frame-rate guard for phones: if frames run slow for a while, drop the render resolution a step (and raise it back
// when there is headroom). Pure: feed it frame times, apply what it returns.
export const PERF = {
  maxRatio: 2, minRatio: 1, step: 0.25,
  slowMs: 24, // average frame slower than this (under ~42 fps) -> step down
  fastMs: 12, // faster than this -> step back up
  windowMs: 1500, // average over this long before deciding
};

export function createGovernor(start = PERF.maxRatio, C = PERF) {
  let ratio = Math.min(C.maxRatio, Math.max(C.minRatio, start)), acc = 0, n = 0;
  return {
    get ratio() { return ratio; },
    /** one frame of ms; returns the new ratio when it changes, else null */
    frame(ms) {
      acc += ms; n++;
      if (acc < C.windowMs) return null;
      const avg = acc / n; acc = 0; n = 0;
      const next = avg > C.slowMs ? Math.max(C.minRatio, ratio - C.step) : avg < C.fastMs ? Math.min(C.maxRatio, ratio + C.step) : ratio;
      if (next === ratio) return null;
      ratio = next; return ratio;
    },
  };
}

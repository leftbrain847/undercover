// Who owns a touch (J, 2026-12-21): each touch is routed ONCE, where it STARTS, by 3D_engine's controlAt over every on-screen
// control (pad, stick, camera button, pause; each registered in PLACES with its radius). A touch that starts on a control goes
// only to that control for its whole life, however far it moves. Only a touch that starts on no control goes to the camera
// (view). Never two owners. Pure: the DOM part (controls.js) forwards pointer events here and draws.
import { CONTROL_PLACES, controlAt, resolvePlaces } from '../../vendor/3d_engine/control_places.js';
import { classifyFlick, padStickValue, padKnob, PAD_STICK_LOOK } from '../../vendor/3d_engine/flick_pad.js';

/** The controls Undercover puts on screen. Add a button here (id + radiusPx + where it sits) and the router knows it. */
export const PLACES = {
  ...CONTROL_PLACES,
  ids: [...CONTROL_PLACES.ids, 'pause'],
  order: [...CONTROL_PLACES.order, 'pause'],
  radiusPx: { ...CONTROL_PLACES.radiusPx, pause: 22 }, // the 40 px round button plus a thumb's slop
  layouts: { play: { ...CONTROL_PLACES.layouts.play, pause: 'follow' } }, // pause: where its CSS puts it (the game passes that spot)
};

/** Where every control sits now: { pad, stick, camera, pause } (px). pause: the pause button's centre, or null (hidden). */
export function placesNow(w, h, side, pause = null, C = PLACES) {
  const at = resolvePlaces(null, w, h, pause, side, C);
  return pause ? { ...at, pause } : (({ pause: _p, ...rest }) => rest)(at);
}

/** The owner of a touch starting at p: a control id, or 'view' (the camera) when it starts on none. */
export const ownerAt = (p, places, C = PLACES) => controlAt(p, places, C) ?? 'view';

/**
 * The router. hooks: { stick(v, knob|null), flick(arm), camera(), pause(), viewDown(t), viewTurn(dxPx), viewEnd(totalDxPx, ms) }.
 * places(): the controls' current spots. Feed it down / move / up / cancel for every pointer.
 */
export function createTouchRouter({ places, hooks, stick = PAD_STICK_LOOK }) {
  const owners = new Map(); // pointerId -> { owner, ... }
  let stickId = null;
  const centre = () => places().stick;
  const stickAt = (x, y) => { const c = centre(), dx = x - c.x, dy = y - c.y; hooks.stick?.(padStickValue(dx, dy, stick), padKnob(dx, dy, stick)); };
  return {
    owner: (id) => owners.get(id)?.owner ?? null,
    get stickHeld() { return stickId !== null; },
    down(id, x, y, t = 0) {
      if (owners.has(id)) return owners.get(id).owner; // a pointer has one owner for life
      const owner = ownerAt({ x, y }, places());
      if (owner === 'stick') { if (stickId !== null) { owners.set(id, { owner: 'none' }); return 'none'; } stickId = id; owners.set(id, { owner }); stickAt(x, y); }
      else if (owner === 'pad') owners.set(id, { owner, samples: [{ x, y, at: t }] });
      else if (owner === 'camera') { owners.set(id, { owner }); hooks.camera?.(); }
      else if (owner === 'pause') { owners.set(id, { owner }); hooks.pause?.(); }
      else { owners.set(id, { owner: 'view', x0: x, last: x, t0: t }); hooks.viewDown?.(t); }
      return owner;
    },
    move(id, x, y, t = 0) {
      const o = owners.get(id); if (!o) return;
      if (o.owner === 'stick') stickAt(x, y);
      else if (o.owner === 'pad') o.samples.push({ x, y, at: t });
      else if (o.owner === 'view') { if (x !== o.last) hooks.viewTurn?.(x - o.last); o.last = x; }
    },
    up(id, x, y, t = 0) {
      const o = owners.get(id); if (!o) return; owners.delete(id);
      if (o.owner === 'stick') { stickId = null; hooks.stick?.({ x: 0, y: 0, m: 0 }, null); }
      else if (o.owner === 'pad') { o.samples.push({ x, y, at: t }); const arm = classifyFlick(o.samples); if (arm) hooks.flick?.(arm); }
      else if (o.owner === 'view') hooks.viewEnd?.(x - o.x0, t - o.t0);
    },
    /** a cancelled touch (a system swipe): the stick lets go, a flick never fires, the camera keeps what it turned */
    cancel(id) {
      const o = owners.get(id); if (!o) return; owners.delete(id);
      if (o.owner === 'stick') { stickId = null; hooks.stick?.({ x: 0, y: 0, m: 0 }, null); }
      else if (o.owner === 'view') hooks.viewEnd?.(0, 0);
    },
  };
}

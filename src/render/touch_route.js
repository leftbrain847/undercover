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

/**
 * The pad's corner zone (J, 2026-12-21, option A: tackles missed because a flick starting just off the pad went to the camera).
 * A touch that starts in the pad's corner of the screen, on no other control, is a pad flick: from the bottom edge up to just
 * below the camera button, and from the pad's side edge to the screen's midline. The side swap mirrors it (the zone follows
 * the pad). The stick, camera button and pause keep their own footprints and win where they overlap.
 */
/** A tap on the view: how far (px) and how long (ms) a finger may stray and still be a tap. */
export const TAP = { px: 12, ms: 320 };

/** Is p in the stick's corner (its half of the screen, from a little above it down)? A tap there missed the stick: it is not a shot. Pure. */
export function nearStick(p, places, scr, gap = 14, C = PLACES) { const k = places.stick; if (!k || !scr?.w) return false; const left = k.x < scr.w / 2; return (left ? p.x < scr.w / 2 : p.x > scr.w / 2) && p.y > k.y - (C.radiusPx.stick ?? 56) - gap; }

export const PAD_ZONE = { belowCameraGapPx: 6, midlineFrac: 0.5 };

/** The zone as a rect { minX, maxX, minY, maxY } (px) for the current places and screen, or null without a screen size. Pure. */
export function padZone(places, screen, Z = PAD_ZONE, C = PLACES) {
  if (!screen || !(screen.w > 0) || !places.pad) return null;
  const mid = screen.w * Z.midlineFrac, left = places.pad.x < mid, top = (places.camera ? places.camera.y + (C.radiusPx.camera ?? 0) + Z.belowCameraGapPx : places.pad.y - (C.radiusPx.pad ?? 0));
  return { minX: left ? 0 : mid, maxX: left ? mid : screen.w, minY: top, maxY: screen.h };
}

/** Where every control sits now: { pad, stick, camera, pause } (px). pause: the pause button's centre, or null (hidden). */
export function placesNow(w, h, side, pause = null, C = PLACES) {
  const at = resolvePlaces(null, w, h, pause, side, C);
  return pause ? { ...at, pause } : (({ pause: _p, ...rest }) => rest)(at);
}

/** The owner of a touch starting at p: a control id, or 'view' (the camera) when it starts on none. */
export function ownerAt(p, places, C = PLACES, screen = null) {
  const own = controlAt(p, places, C); if (own) return own; // the stick, camera button, pause and the pad itself win
  const z = padZone(places, screen, PAD_ZONE, C);
  return z && p.x >= z.minX && p.x <= z.maxX && p.y >= z.minY && p.y <= z.maxY ? 'pad' : 'view';
}

/**
 * The router. hooks: { stick(v, knob|null), flick(arm), camera(), pause(), viewDown(t), viewTurn(dxPx), viewEnd(totalDxPx, ms) }.
 * viewTilt(dyPx): the drag's up and down; viewTap(x, y): a touch on no control that came up where it went down.
 * places(): the controls' current spots. Feed it down / move / up / cancel for every pointer.
 */
export function createTouchRouter({ places, hooks, stick = PAD_STICK_LOOK, screen = () => null }) {
  const owners = new Map(); // pointerId -> { owner, ... }
  let stickId = null;
  const centre = () => places().stick;
  const stickAt = (x, y) => { const c = centre(), dx = x - c.x, dy = y - c.y; hooks.stick?.(padStickValue(dx, dy, stick), padKnob(dx, dy, stick)); };
  return {
    owner: (id) => owners.get(id)?.owner ?? null,
    get stickHeld() { return stickId !== null; },
    down(id, x, y, t = 0) {
      if (owners.has(id)) return owners.get(id).owner; // a pointer has one owner for life
      const owner = ownerAt({ x, y }, places(), PLACES, screen());
      if (owner === 'stick') { if (stickId !== null) { owners.set(id, { owner: 'none' }); return 'none'; } stickId = id; owners.set(id, { owner }); stickAt(x, y); }
      else if (owner === 'pad') owners.set(id, { owner, samples: [{ x, y, at: t }] });
      else if (owner === 'camera') { owners.set(id, { owner }); hooks.camera?.(); }
      else if (owner === 'pause') { owners.set(id, { owner }); hooks.pause?.(); }
      else { owners.set(id, { owner: 'view', x0: x, y0: y, last: x, lastY: y, t0: t }); hooks.viewDown?.(t); }
      return owner;
    },
    move(id, x, y, t = 0) {
      const o = owners.get(id); if (!o) return;
      if (o.owner === 'stick') stickAt(x, y);
      else if (o.owner === 'pad') o.samples.push({ x, y, at: t });
      else if (o.owner === 'view') { if (x !== o.last) hooks.viewTurn?.(x - o.last); if (y !== o.lastY) hooks.viewTilt?.(y - o.lastY); o.last = x; o.lastY = y; }
    },
    up(id, x, y, t = 0) {
      const o = owners.get(id); if (!o) return; owners.delete(id);
      if (o.owner === 'stick') { stickId = null; hooks.stick?.({ x: 0, y: 0, m: 0 }, null); }
      else if (o.owner === 'pad') { o.samples.push({ x, y, at: t }); const arm = classifyFlick(o.samples); if (arm) hooks.flick?.(arm); }
      else if (o.owner === 'view') { hooks.viewEnd?.(x - o.x0, t - o.t0); if (Math.hypot(x - o.x0, y - o.y0) <= TAP.px && t - o.t0 <= TAP.ms && !nearStick({ x: o.x0, y: o.y0 }, places(), screen())) hooks.viewTap?.(x, y); }
    },
    /** a cancelled touch (a system swipe): the stick lets go, a flick never fires, the camera keeps what it turned */
    cancel(id) {
      const o = owners.get(id); if (!o) return; owners.delete(id);
      if (o.owner === 'stick') { stickId = null; hooks.stick?.({ x: 0, y: 0, m: 0 }, null); }
      else if (o.owner === 'view') hooks.viewEnd?.(0, 0);
    },
  };
}

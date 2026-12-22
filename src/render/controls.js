// Touch and keyboard input for the player, football_game's two thumbs: the steering stick bottom right, flicks that
// start on the flick pad bottom left (3D_engine's pad, drawn by pad_draw.js), a drag that starts on no control turns the camera, a small
// Cam icon and the pause button; touch_route.js decides who owns each touch. The pure parts (stick shaping, camera-relative direction, camera placement) are
// exported for tests; the DOM part is bindControls().
import { PAD, PAD_ARMS, armTargets, padLitAt, fireWord, armWords, loadControlsSide, saveControlsSide, controlsSideKey, SIDE_GAME_ID, START_SIDE } from './flick_pad.js';
import { createTouchRouter, placesNow } from './touch_route.js';
import { createAutoCam, streetAlong, AUTO_CAM } from '../../vendor/3d_engine/auto_cam.js';
import { CAMERA } from './config.js';
import { drawPad, drawStick } from './pad_draw.js';

export const CONTROLS = {
  stick: { radius: 56, dead: 0.12, curve: 1.4 }, // px: the stick's shaping (keyboard and tests; the on-screen stick is flick_pad.js STICK)
  turn: { perPx: 0.008, keys: 2.2, scale: 1 }, // scale: the pause sheet's camera turn speed // camera yaw: radians per dragged px, radians/s from keys
  cams: {
    shoulder: { back: 6.4, up: 3.2, side: 0, look: 1.2, lookAhead: 3 }, // behind him, centred, the hero about a quarter of the screen's height (J, 2026-12-21)
    raised: { back: 9, up: 8.5, side: 0, look: 1.0, lookAhead: 1.5 },
    overhead: { back: 2, up: 22, side: 0, look: 0, lookAhead: 0.5 },
    // inside a building the camera comes in close behind you, under the ceiling (the roof is off for the higher two); one per outdoor preset
    in_shoulder: { back: 3.3, up: 2.45, side: 0, look: 1.05, lookAhead: 1.6 }, in_raised: { back: 4.2, up: 6.4, side: 0, look: 0.6, lookAhead: 0.9 }, in_overhead: { back: 1.2, up: 11, side: 0, look: 0, lookAhead: 0.4 },
  },
  camOrder: ['shoulder', 'raised', 'overhead'], // the Cam button cycles these
  camLabels: { shoulder: 'Shoulder', raised: 'Raised', overhead: 'Overhead' },
  first: { eye: 1.66, ahead: 0.06, right: 0.13, // m the eye sits right of the middle, over the gun
     pitch: [-0.6, 0.6], perPx: 0.005 }, // first person, while a gun is out: eye height (m), how far you can look down and up (radians)
  subjectLabel: 'Player', // the camera Adjust mode's subject slider
  camEase: 8,
  // the auto camera (J, 2026-12-21): while the hero moves and nobody turns the camera, it eases round behind the
  // hero's facing; a manual turn takes over for holdS. backOff: how much it still follows when the hero runs toward the
  // camera (cos of the gap; at -backOff it stops), so it never swings round while you back up.
  auto: { on: true, settleS: CAMERA.chase.tauS * 4.6, /* 4.6 time constants leave 1% (autoYaw settleS) */ holdS: 3, backOff: 0.6, storageKey: 'undercover.autoCam' },
};

/** Shape a raw stick offset (px) into a value: x right, y down, length 0..1 after the dead zone and response curve. */
export function shapeStick(dx, dy, C = CONTROLS.stick) {
  const r = Math.hypot(dx, dy) / C.radius;
  if (r < C.dead) return { x: 0, y: 0, m: 0 };
  const m = Math.pow(Math.min(1, (r - C.dead) / (1 - C.dead)), C.curve), k = m / (r * C.radius);
  return { x: dx * k, y: dy * k, m };
}

/** Stick value to a ground direction for a camera looking along yaw (yaw 0 looks toward -z). */
export function stickToWorld(v, yaw) {
  const fx = -Math.sin(yaw), fz = -Math.cos(yaw); // forward
  const rx = Math.cos(yaw), rz = -Math.sin(yaw); // right
  return { dx: rx * v.x - fx * v.y, dz: rz * v.x - fz * v.y };
}

/** The angle a - b wrapped to -π..π. */
export function angleGap(a, b) { return Math.atan2(Math.sin(a - b), Math.cos(a - b)); }

/**
 * One frame of the auto camera: yaw eased toward behind the hero's facing (heading 0 = +z; the camera behind looks the
 * same way at yaw = heading + π), settling in about settleS, gentler the more the hero faces the camera and still when
 * he runs straight at it. Pure.
 */
export function autoYaw(yaw, heading, dt, C = CONTROLS.auto) {
  const gap = angleGap(heading + Math.PI, yaw), w = Math.min(1, Math.max(0, (Math.cos(gap) + C.backOff) / (1 + C.backOff)));
  return yaw + gap * w * (1 - Math.exp((-4.6 / C.settleS) * Math.max(0, dt))); // 4.6: e^-4.6 = 1% left after settleS
}

/**
 * One frame of the steady chase camera (the default): the yaw eases toward behind the hero's heading while he moves and the last
 * manual turn is holdS old. Mutates S.yaw. Returns null: no distance change, no look-ahead (the view stays on the hero). Pure but for S.
 */
export function chaseStep(S, dt, now, hero, C = CONTROLS.auto) {
  const moving = Math.hypot(hero.vx ?? 0, hero.vz ?? 0) > 0.3;
  if (autoCamActive(true, moving, now, S.manualAt, C)) S.yaw = autoYaw(S.yaw, hero.heading ?? 0, dt, C);
  return null;
}

/** Does the auto camera turn now? Only when it's on, the hero moves, and the last manual turn is holdS old. Pure. */
export function autoCamActive(on, moving, now, manualAt, C = CONTROLS.auto) { return !!on && !!moving && now - manualAt >= C.holdS * 1000; }

/** The camera mode after `mode` on the Cam button. */
/** Are the pad, stick and camera button on screen? From load (even during the opening, when they do nothing yet) until paused. Pure. */
export function padVisible(ready, paused) { return !!ready && !paused; }
export function nextCam(mode, C = CONTROLS) { const o = C.camOrder; return o[(o.indexOf(mode) + 1) % o.length]; }

/** Where the camera wants to be for a player at p, yaw, mode: { eye, look }. */
export function cameraFor(p, yaw, mode, C = CONTROLS.cams) {
  const c = C[mode] ?? C.shoulder, fx = -Math.sin(yaw), fz = -Math.cos(yaw), rx = Math.cos(yaw), rz = -Math.sin(yaw);
  return {
    eye: { x: p.x - fx * c.back + rx * c.side, y: (p.y ?? 0) + c.up, z: p.z - fz * c.back + rz * c.side },
    look: { x: p.x + fx * c.lookAhead + rx * c.side * 0.5, y: (p.y ?? 0) + c.look, z: p.z + fz * c.lookAhead + rz * c.side * 0.5 },
  };
}

const css = `
#ctl-pad{position:fixed;inset:0;width:100%;height:100%;pointer-events:none}
.ctl-btn{position:fixed;border-radius:50%;border:1.5px solid rgba(255,255,255,.55);background:rgba(255,255,255,.12);color:#fff;display:flex;align-items:center;justify-content:center;padding:0;box-sizing:border-box;touch-action:none;pointer-events:none;backdrop-filter:blur(2px);-webkit-backdrop-filter:blur(2px)}
.ctl-btn svg{width:20px;height:20px;fill:none;stroke:#fff;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
#ctl-cam{width:40px;height:40px}
#ctl-pause{right:calc(12px + env(safe-area-inset-right));top:calc(58px + env(safe-area-inset-top));width:40px;height:40px}
`;
const ICONS = {
  cam: '<svg viewBox="0 0 24 24"><rect x="3" y="7" width="13" height="10" rx="2"/><path d="M16 11l5-3v8l-5-3z"/></svg>',
  pause: '<svg viewBox="0 0 24 24"><path d="M9 6v12M15 6v12" stroke-width="3"/></svg>',
};

/** The label a nearby() entry shows on the button. */
export const LABELS = { knockout: 'Knock out', take_outfit: 'Take outfit', drag: 'Drag', hide_body: 'Hide body', pick_up: 'Pick up', use_item: 'Use', shoot: 'Shoot' };
export function labelOf(n) { return n.label ?? LABELS[n.type] ?? n.type; }
/** The act() call for a nearby() entry: its type and whichever target fields it carries. */
export function actionOf(n) {
  const a = { type: n.type };
  for (const k of ['targetId', 'itemId', 'stashId', 'room']) if (n[k] != null) a[k] = n[k];
  return a;
}

/**
 * Bind the controls: the steering stick bottom right, the flick pad bottom left (flicks that start on the pad: ▲ tackle,
 * ▼ engage an item or body / release, ◀ take outfit, ▶ use), a drag that starts off every control turns the camera, a small Cam icon and the pause button.
 * Returns { frame(dt), update(player, nearby, people, where), draw(now), yaw, mode, setMode, targets }.
 */
export function bindControls(host, { onAct, onTap, onCam, onCamNext, onPause, yaw = 0 }) {
  const style = document.createElement('style'); style.textContent = css; document.head.appendChild(style);
  const canvas = Object.assign(document.createElement('canvas'), { id: 'ctl-pad' });
  const cam = Object.assign(document.createElement('button'), { id: 'ctl-cam', className: 'ctl-btn', innerHTML: ICONS.cam, title: 'Camera' });
  const pause = Object.assign(document.createElement('button'), { id: 'ctl-pause', className: 'ctl-btn', innerHTML: ICONS.pause, title: 'Pause' });
  host.append(canvas, cam, pause);
  let store = null, saved = null; try { store = globalThis.localStorage ?? null; saved = store?.getItem(CONTROLS.auto.storageKey) ?? null; } catch { store = null; } // storage can be blocked: play on without it
  const S = { pitch: 0, yaw, manualAt: -Infinity, auto: saved == null ? CONTROLS.auto.on : saved === '1', mode: 'shoulder', v: { x: 0, y: 0, m: 0 }, knob: null, keys: new Set(), targets: {}, last: null, word: null, spots: null, w: 0, h: 0 };
  S.cam = createAutoCam({ yaw, config: { ...AUTO_CAM, pull: { ...AUTO_CAM.pull, maxExtra: Math.min(AUTO_CAM.pull.maxExtra, CAMERA.autoV2.pullMax - 1) } } }); // 3D_engine's auto camera v2: follows the street, pulls back with speed, snaps at crossroads, leans to the focus
  S.side = loadControlsSide(store, controlsSideKey(SIDE_GAME_ID), START_SIDE); // J, 2026-12-22: the stick starts on the left, the pad and camera on the right
  S.places = null;
  // every touch has one owner, decided where it starts (touch_route.js): the pad, the stick, the camera button, pause, or the camera view
  const router = createTouchRouter({
    places: () => S.places,
    screen: () => ({ w: S.w, h: S.h }),
    hooks: {
      stick(v, knob) { S.v = v; S.knob = knob; },
      flick: (arm) => fire(arm),
      camera: () => toggleCam(),
      pause: () => onPause?.(),
      viewDown: () => { S.manualAt = performance.now(); S.cam.touch(S.manualAt); S.yawAtDown = S.yaw; },
      viewTurn: (dx) => { S.manualAt = performance.now(); S.yaw -= dx * CONTROLS.turn.perPx * CONTROLS.turn.scale; }, // a drag off every control turns the camera (and holds the auto camera off)
      viewTilt: (dy) => { const F = CONTROLS.first; S.pitch = Math.max(F.pitch[0], Math.min(F.pitch[1], S.pitch - dy * F.perPx * CONTROLS.turn.scale)); },
      viewTap: (x, y) => onTap?.(x, y),
      viewEnd: (dx, ms) => { if (CAMERA.autoV2.enabled && S.hero && S.axes) { S.cam.yaw = S.yaw; S.cam.swipe(dx, ms, S.hero, S.axes, performance.now(), S.yawAtDown ?? S.yaw); } }, // a quick swipe at a crossroads snaps to the side street (engine auto camera)
    },
  });

  function layout() {
    const w = host.clientWidth || innerWidth, h = host.clientHeight || innerHeight, dpr = Math.min(2, devicePixelRatio || 1);
    const pr = pause.getBoundingClientRect(), pc = pr.width ? { x: pr.left + pr.width / 2, y: pr.top + pr.height / 2 } : null; // pause: where its CSS puts it
    if (w === S.w && h === S.h && S.places && (!pc || (S.places.pause && S.places.pause.x === pc.x && S.places.pause.y === pc.y))) return;
    S.w = w; S.h = h; canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr); S.dpr = dpr;
    S.places = placesNow(w, h, S.side, pc); S.spots = S.places;
    const c = S.places.camera, r = 20;
    cam.style.left = `${c.x - r}px`; cam.style.top = `${c.y - r}px`;
  }
  layout(); addEventListener('resize', layout);
  const blocked = (e) => e.target.closest?.('.hud-hit, .sheet'); // other UI (the HUD's tap targets, the pause sheet) keeps its own touches
  addEventListener('mousedown', (e) => { if (e.button === 2) e.preventDefault(); });
  addEventListener('pointerdown', (e) => { if (blocked(e)) return; layout(); router.down(e.pointerId, e.clientX, e.clientY, e.timeStamp); });
  addEventListener('pointermove', (e) => router.move(e.pointerId, e.clientX, e.clientY, e.timeStamp));
  addEventListener('pointerup', (e) => router.up(e.pointerId, e.clientX, e.clientY, e.timeStamp));
  addEventListener('pointercancel', (e) => router.cancel(e.pointerId));
  const KEYS = { ' ': 'up', e: 'up', f: 'down', r: 'left', g: 'right', enter: 'right' };
  addEventListener('keydown', (e) => {
    const k = e.key.toLowerCase(); S.keys.add(k);
    if (KEYS[k] && !e.repeat) fire(KEYS[k]);
    if (k === 'c') toggleCam();
    if (k === 'p' || k === 'escape') onPause?.();
  });
  addEventListener('keyup', (e) => S.keys.delete(e.key.toLowerCase()));
  addEventListener('blur', () => S.keys.clear()); // a keyup lost while away never leaves the player walking

  function fire(arm) {
    const n = S.targets[arm]; if (!n) return;
    S.last = { arm, at: performance.now() }; S.word = { text: fireWord(n, arm), at: S.last.at };
    onAct(actionOf(n));
  }
  const toggleCam = () => { if (onCamNext) return onCamNext(); S.mode = nextCam(S.mode); onCam?.(S.mode); };

  return {
    get yaw() { return S.yaw; },
    get mode() { return S.mode; },
    get pitch() { return S.pitch; }, setPitch(v) { S.pitch = v; },
    get turning() { return performance.now() - S.manualAt < 400; },
    get targets() { return S.targets; },
    get autoCam() { return S.auto; },
    get side() { return S.side; },
    get places() { return S.places; },
    get router() { return router; },
    /** the pad on the other side (the pause sheet's switch), saved on this device */
    setSide(side) { S.side = side; saveControlsSide(store, side, controlsSideKey(SIDE_GAME_ID)); S.w = 0; layout(); },
    /** a room's fixed camera sets the yaw so the stick stays screen-relative */
    setYaw(y) { S.yaw = y; },
    /** the pause sheet's Auto camera switch, saved on this device */
    setAutoCam(on) { S.auto = !!on; try { store?.setItem(CONTROLS.auto.storageKey, on ? '1' : '0'); } catch { /* private mode: this session only */ } },
    /**
     * Per frame, after the hero is placed (his x, z, velocity and heading, in the engine town's frame; axes: roadAxes(plan);
     * focus: state.focus as { x, z } or null): 3D_engine's auto camera v2 turns the view along the street he walks, pulls
     * back with his speed, snaps 90 degrees on a quick swipe at a crossroads and leans toward the focus. Off the streets
     * (a square, a yard) it still eases behind his facing. Returns { distanceScale, look: { x, z } } or null when off.
     */
    follow(dt, now, hero, axes, focus = null) {
      S.hero = hero; S.axes = axes;
      if (!S.auto) return null;
      if (!CAMERA.autoV2.enabled) return chaseStep(S, dt, now, hero); // the steady chase: no street-following, no snaps, no pull-back
      S.cam.yaw = S.yaw;
      const moving = Math.hypot(hero.vx ?? 0, hero.vz ?? 0) > 0.3, v = S.cam.step(dt, now, hero, axes, focus);
      if (v.mode !== 'manual') S.yaw = v.yaw;
      if (v.mode === 'auto' && !streetAlong(axes, hero) && autoCamActive(true, moving, now, S.manualAt)) S.yaw = autoYaw(S.yaw, hero.heading ?? 0, dt);
      return { distanceScale: v.distanceScale, look: v.look };
    },
    setMode(m, notify = true) { S.mode = m; if (notify) onCam?.(m); },
    fire,
    /** per frame: turn with keys, return the sim move */
    frame(dt) {
      const k = S.keys; let v = S.v;
      if (!router.stickHeld) {
        const x = (k.has('d') || k.has('arrowright') ? 1 : 0) - (k.has('a') || k.has('arrowleft') ? 1 : 0);
        const y = (k.has('s') || k.has('arrowdown') ? 1 : 0) - (k.has('w') || k.has('arrowup') ? 1 : 0);
        const m = Math.hypot(x, y); v = m ? { x: x / m, y: y / m, m: 1 } : { x: 0, y: 0, m: 0 };
      }
      if (k.has('j')) S.yaw += CONTROLS.turn.keys * dt; if (k.has('l')) S.yaw -= CONTROLS.turn.keys * dt;
      if (k.has('j') || k.has('l')) { S.manualAt = performance.now(); S.cam.touch(S.manualAt); }
      return stickToWorld(v, S.yaw);
    },
    /** what each arm would do now, from the sim's nearby() (people: the drawn people; where: id -> drawn {x, z, heading}) */
    update(player, nearby, people = [], where = null) { S.targets = armTargets(nearby ?? [], player, people, where); },
    /** draw the pad and the stick for this frame (show: false hides them, e.g. paused or during the intro) */
    draw(now, show = true, warm = 0) {
      layout();
      const x = canvas.getContext('2d'); if (!x) return;
      x.setTransform(S.dpr, 0, 0, S.dpr, 0, 0); x.clearRect(0, 0, S.w, S.h);
      cam.style.display = pause.style.display = show ? '' : 'none';
      if (!show) return;
      const ready = Object.fromEntries(PAD_ARMS.map((a) => [a.arm, !!S.targets[a.arm]]));
      const word = S.word && now - S.word.at < PAD.wordMs ? S.word.text : null;
      drawPad(x, S.places.pad, { ready, lit: padLitAt(S.last, now), word, words: armWords(S.targets), warm });
      drawStick(x, S.places.stick, S.knob);
    },
  };
}

/**
 * Keep the camera on the player's side of free-standing walls (the retaining wall, the perimeter): walls are
 * { a: {x, z}, b: {x, z}, height }. If the line from the player to the camera crosses one below its top, the camera
 * stops short of it (gap m).
 */
export function clampToWalls(from, to, walls, gap = 0.35, lift = 3.5) {
  // first choice: rise over the wall (up to `lift` m above where the camera wanted to be) and keep the distance
  // (the height the camera needs so the sight line clears the wall's top where it crosses)
  const over = Math.max(0, ...walls.map((w) => { const t = crosses(from, to, w); return t > 0 ? from.y + (w.height + 0.5 - from.y) / t : 0; }));
  if (over > to.y && over - to.y <= lift) return clampToWalls(from, { ...to, y: over }, walls, gap, -1);
  let tMin = 1;
  const dx = to.x - from.x, dz = to.z - from.z;
  for (const w of walls) {
    const ex = w.b.x - w.a.x, ez = w.b.z - w.a.z, den = dx * ez - dz * ex;
    if (Math.abs(den) < 1e-9) continue;
    const t = ((w.a.x - from.x) * ez - (w.a.z - from.z) * ex) / den, u = ((w.a.x - from.x) * dz - (w.a.z - from.z) * dx) / den;
    if (t <= 0 || t >= tMin || u < 0 || u > 1) continue;
    const y = from.y + (to.y - from.y) * t;
    if (y > w.height + 0.3) continue;
    tMin = Math.max(0, t - gap / Math.max(1e-6, Math.hypot(dx, dz)));
  }
  return { x: from.x + dx * tMin, y: from.y + (to.y - from.y) * tMin, z: from.z + dz * tMin };
}

function crosses(from, to, w) {
  const dx = to.x - from.x, dz = to.z - from.z, ex = w.b.x - w.a.x, ez = w.b.z - w.a.z, den = dx * ez - dz * ex;
  if (Math.abs(den) < 1e-9) return -1;
  const t = ((w.a.x - from.x) * ez - (w.a.z - from.z) * ex) / den, u = ((w.a.x - from.x) * dz - (w.a.z - from.z) * dx) / den;
  return t > 0 && t < 1 && u >= 0 && u <= 1 && from.y + (to.y - from.y) * t <= w.height + 0.3 ? t : -1;
}

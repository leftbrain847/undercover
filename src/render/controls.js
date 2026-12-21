// Touch and keyboard input for the player, football_game's two thumbs: the steering stick bottom right, flicks anywhere
// off it read by the flick pad bottom left (flick_pad.js, drawn by pad_draw.js), a slow drag turns the camera, a small
// Cam icon and the pause button. The pure parts (stick shaping, camera-relative direction, camera placement) are
// exported for tests; the DOM part is bindControls().
import { PAD, PAD_ARMS, STICK, controlSpots, classifyFlick, armTargets, padLitAt, fireWord, armWords } from './flick_pad.js';
import { drawPad, drawStick } from './pad_draw.js';

export const CONTROLS = {
  stick: { radius: 56, dead: 0.12, curve: 1.4 }, // px: the stick's shaping (keyboard and tests; the on-screen stick is flick_pad.js STICK)
  turn: { perPx: 0.008, keys: 2.2, scale: 1 }, // scale: the pause sheet's camera turn speed // camera yaw: radians per dragged px, radians/s from keys
  cams: {
    shoulder: { back: 3.2, up: 1.9, side: 0.7, look: 1.55, lookAhead: 4 },
    raised: { back: 9, up: 8.5, side: 0, look: 1.0, lookAhead: 1.5 },
    overhead: { back: 2, up: 22, side: 0, look: 0, lookAhead: 0.5 },
  },
  camOrder: ['shoulder', 'raised', 'overhead'], // the Cam button cycles these
  camLabels: { shoulder: 'Shoulder', raised: 'Raised', overhead: 'Overhead' },
  subjectLabel: 'Player', // the camera Adjust mode's subject slider
  camEase: 8,
  // the auto camera (J, 2026-12-21): while the hero moves and nobody turns the camera, it eases round behind the
  // hero's facing; a manual turn takes over for holdS. backOff: how much it still follows when the hero runs toward the
  // camera (cos of the gap; at -backOff it stops), so it never swings round while you back up.
  auto: { on: true, settleS: 1.5, holdS: 3, backOff: 0.6, storageKey: 'undercover.autoCam' },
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
.ctl-btn{position:fixed;border-radius:50%;border:1.5px solid rgba(255,255,255,.55);background:rgba(255,255,255,.12);color:#fff;display:flex;align-items:center;justify-content:center;padding:0;box-sizing:border-box;touch-action:none;pointer-events:auto;backdrop-filter:blur(2px);-webkit-backdrop-filter:blur(2px)}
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
 * Bind the controls: the steering stick bottom right, the flick pad bottom left (flicks anywhere off the stick: ▲ tackle,
 * ▼ engage an item or body / release, ◀ take outfit, ▶ use), a slow drag off the stick turns the camera, a small Cam icon and the pause button.
 * Returns { frame(dt), update(player, nearby, people, where), draw(now), yaw, mode, setMode, targets }.
 */
export function bindControls(host, { onAct, onCam, onCamNext, onPause, yaw = 0 }) {
  const style = document.createElement('style'); style.textContent = css; document.head.appendChild(style);
  const canvas = Object.assign(document.createElement('canvas'), { id: 'ctl-pad' });
  const cam = Object.assign(document.createElement('button'), { id: 'ctl-cam', className: 'ctl-btn', innerHTML: ICONS.cam, title: 'Camera' });
  const pause = Object.assign(document.createElement('button'), { id: 'ctl-pause', className: 'ctl-btn', innerHTML: ICONS.pause, title: 'Pause' });
  host.append(canvas, cam, pause);
  const store = typeof localStorage !== 'undefined' ? localStorage : null;
  const saved = store?.getItem(CONTROLS.auto.storageKey);
  const S = { yaw, manualAt: -Infinity, auto: saved == null ? CONTROLS.auto.on : saved === '1', mode: 'shoulder', v: { x: 0, y: 0, m: 0 }, knob: null, keys: new Set(), targets: {}, last: null, word: null, spots: null, w: 0, h: 0 };
  let stickId = null; const flicks = new Map(); // pointerId -> { samples, yaw0, lastX }

  function layout() {
    const w = host.clientWidth || innerWidth, h = host.clientHeight || innerHeight, dpr = Math.min(2, devicePixelRatio || 1);
    if (w === S.w && h === S.h) return;
    S.w = w; S.h = h; canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr); S.dpr = dpr;
    S.spots = controlSpots(w, h);
    cam.style.left = `${S.spots.stick.x - 20}px`; cam.style.top = `${S.spots.stick.y - STICK.radiusPx - 56}px`;
  }
  layout(); addEventListener('resize', layout);
  const blocked = (e) => e.target.closest?.('.ctl-btn, .hud-hit, .sheet');
  addEventListener('pointerdown', (e) => {
    if (blocked(e)) return;
    const st = S.spots.stick;
    if (stickId === null && Math.hypot(e.clientX - st.x, e.clientY - st.y) <= STICK.radiusPx * 1.35) { stickId = e.pointerId; moveStick(e); return; }
    flicks.set(e.pointerId, { samples: [{ x: e.clientX, y: e.clientY, at: e.timeStamp }], yaw0: S.yaw, manual0: S.manualAt, lastX: e.clientX });
  });
  function moveStick(e) {
    const st = S.spots.stick, dx = e.clientX - st.x, dy = e.clientY - st.y, r = Math.min(1, STICK.radiusPx / Math.max(1, Math.hypot(dx, dy)));
    S.knob = { x: dx * r, y: dy * r }; S.v = shapeStick(dx, dy, { radius: STICK.radiusPx, dead: STICK.dead, curve: STICK.curve });
  }
  addEventListener('pointermove', (e) => {
    if (e.pointerId === stickId) { moveStick(e); return; }
    const f = flicks.get(e.pointerId); if (!f) return;
    f.samples.push({ x: e.clientX, y: e.clientY, at: e.timeStamp });
    if (e.clientX !== f.lastX) S.manualAt = performance.now(); S.yaw -= (e.clientX - f.lastX) * CONTROLS.turn.perPx * CONTROLS.turn.scale; f.lastX = e.clientX; // a slow drag turns the camera (and holds the auto camera off)
  });
  const up = (e) => {
    if (e.pointerId === stickId) { stickId = null; S.knob = null; S.v = { x: 0, y: 0, m: 0 }; }
    const f = flicks.get(e.pointerId); if (!f) return; flicks.delete(e.pointerId);
    f.samples.push({ x: e.clientX, y: e.clientY, at: e.timeStamp });
    const arm = classifyFlick(f.samples);
    if (arm) { S.yaw = f.yaw0; S.manualAt = f.manual0; fire(arm); } // a flick, not a camera turn
  };
  addEventListener('pointerup', up);
  addEventListener('pointercancel', (e) => { // a cancelled touch (a system swipe) never fires an arm
    if (e.pointerId === stickId) { stickId = null; S.knob = null; S.v = { x: 0, y: 0, m: 0 }; }
    const f = flicks.get(e.pointerId); if (f) { flicks.delete(e.pointerId); S.yaw = f.yaw0; S.manualAt = f.manual0; }
  });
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
  cam.addEventListener('pointerdown', (e) => { e.preventDefault(); toggleCam(); });
  pause.addEventListener('pointerdown', (e) => { e.preventDefault(); onPause?.(); });

  return {
    get yaw() { return S.yaw; },
    get mode() { return S.mode; },
    get targets() { return S.targets; },
    get autoCam() { return S.auto; },
    /** a room's fixed camera sets the yaw so the stick stays screen-relative */
    setYaw(y) { S.yaw = y; },
    /** the pause sheet's Auto camera switch, saved on this device */
    setAutoCam(on) { S.auto = !!on; try { store?.setItem(CONTROLS.auto.storageKey, on ? '1' : '0'); } catch { /* private mode: this session only */ } },
    /** per frame, after the hero is placed: the auto camera eases round behind his facing while he moves */
    follow(dt, heading, moving) { if (autoCamActive(S.auto, moving, performance.now(), S.manualAt)) S.yaw = autoYaw(S.yaw, heading, dt); },
    setMode(m, notify = true) { S.mode = m; if (notify) onCam?.(m); },
    fire,
    /** per frame: turn with keys, return the sim move */
    frame(dt) {
      const k = S.keys; let v = S.v;
      if (stickId === null) {
        const x = (k.has('d') || k.has('arrowright') ? 1 : 0) - (k.has('a') || k.has('arrowleft') ? 1 : 0);
        const y = (k.has('s') || k.has('arrowdown') ? 1 : 0) - (k.has('w') || k.has('arrowup') ? 1 : 0);
        const m = Math.hypot(x, y); v = m ? { x: x / m, y: y / m, m: 1 } : { x: 0, y: 0, m: 0 };
      }
      if (k.has('j')) S.yaw += CONTROLS.turn.keys * dt; if (k.has('l')) S.yaw -= CONTROLS.turn.keys * dt;
      if (k.has('j') || k.has('l')) S.manualAt = performance.now();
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
      drawPad(x, S.spots.pad, { ready, lit: padLitAt(S.last, now), word, words: armWords(S.targets), warm });
      drawStick(x, S.spots.stick, S.knob);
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

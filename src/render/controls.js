// Touch and keyboard input for the player: a floating move stick (appears where the left thumb lands), a camera drag on
// the right, one context button fed by sim.nearby(), an item slot, and a camera toggle. The pure parts (stick shaping,
// camera-relative direction, camera placement) are exported for tests; the DOM part is bindControls().
export const CONTROLS = {
  stick: { radius: 56, dead: 0.12, curve: 1.4, leftShare: 0.55 }, // px; stick lives on the left 55% of the screen
  turn: { perPx: 0.008, keys: 2.2 }, // camera yaw: radians per dragged px, radians/s from keys
  cams: {
    shoulder: { back: 3.2, up: 1.9, side: 0.7, look: 1.55, lookAhead: 4 },
    raised: { back: 9, up: 8.5, side: 0, look: 1.0, lookAhead: 1.5 },
    overhead: { back: 2, up: 22, side: 0, look: 0, lookAhead: 0.5 },
  },
  camOrder: ['shoulder', 'raised', 'overhead'], // the Cam button cycles these
  camLabels: { shoulder: 'Cam: Shoulder', raised: 'Cam: Raised', overhead: 'Cam: Overhead' },
  camEase: 8,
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

/** The camera mode after `mode` on the Cam button. */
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
#ctl-stick{position:fixed;width:112px;height:112px;margin:-56px 0 0 -56px;border-radius:50%;border:2px solid rgba(255,244,220,.55);background:rgba(40,25,15,.18);display:none;pointer-events:none}
#ctl-knob{position:absolute;left:34px;top:34px;width:44px;height:44px;border-radius:50%;background:rgba(255,244,220,.75)}
.ctl-btn{position:fixed;border-radius:50%;border:2px solid rgba(255,244,220,.8);background:rgba(58,32,20,.72);color:#f6ead0;font:600 13px/1.1 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;display:flex;align-items:center;justify-content:center;text-align:center;padding:6px;box-sizing:border-box;touch-action:none;pointer-events:auto}
#ctl-act{right:calc(22px + env(safe-area-inset-right));bottom:calc(34px + env(safe-area-inset-bottom));width:96px;height:96px;font-size:14px}
#ctl-act.off{opacity:.35}
#ctl-item{right:calc(128px + env(safe-area-inset-right));bottom:calc(30px + env(safe-area-inset-bottom));width:62px;height:62px;font-size:11px}
#ctl-cam{right:calc(22px + env(safe-area-inset-right));bottom:calc(140px + env(safe-area-inset-bottom));min-width:50px;width:auto;padding:0 8px;height:50px;font-size:11px}
#ctl-more{position:fixed;right:calc(124px + env(safe-area-inset-right));bottom:calc(100px + env(safe-area-inset-bottom));display:flex;flex-direction:column;gap:6px;pointer-events:auto}
#ctl-more button{border-radius:14px;border:1px solid rgba(255,244,220,.7);background:rgba(58,32,20,.78);color:#f6ead0;font:600 12px -apple-system,BlinkMacSystemFont,sans-serif;padding:7px 10px}
`;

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
 * Bind controls to the page. host: the HUD element. Returns { update(state, nearby), yaw, mode, move } where move is
 * the current camera-relative direction to send to the sim.
 */
export function bindControls(host, { onAct, onCam, yaw = 0 }) {
  const style = document.createElement('style'); style.textContent = css; document.head.appendChild(style);
  const stick = Object.assign(document.createElement('div'), { id: 'ctl-stick' }); stick.innerHTML = '<div id="ctl-knob"></div>';
  const act = Object.assign(document.createElement('button'), { id: 'ctl-act', className: 'ctl-btn off', textContent: '—' });
  const item = Object.assign(document.createElement('button'), { id: 'ctl-item', className: 'ctl-btn', textContent: 'No item' });
  const cam = Object.assign(document.createElement('button'), { id: 'ctl-cam', className: 'ctl-btn', textContent: CONTROLS.camLabels.shoulder });
  const more = Object.assign(document.createElement('div'), { id: 'ctl-more' });
  host.append(stick, act, item, cam, more);
  const knob = stick.firstChild;
  const S = { yaw, mode: 'shoulder', v: { x: 0, y: 0, m: 0 }, keys: new Set(), options: [], item: null };
  let stickId = null, turnId = null, ox = 0, oy = 0, lastX = 0;

  addEventListener('pointerdown', (e) => {
    if (e.target.closest?.('.ctl-btn, #ctl-more, .hud-hit')) return;
    if (e.clientX < innerWidth * CONTROLS.stick.leftShare && stickId === null) {
      stickId = e.pointerId; ox = e.clientX; oy = e.clientY;
      stick.style.left = `${ox}px`; stick.style.top = `${oy}px`; stick.style.display = 'block';
    } else if (turnId === null) { turnId = e.pointerId; lastX = e.clientX; }
  });
  addEventListener('pointermove', (e) => {
    if (e.pointerId === stickId) {
      const dx = e.clientX - ox, dy = e.clientY - oy, r = Math.min(1, CONTROLS.stick.radius / Math.max(1, Math.hypot(dx, dy)));
      knob.style.transform = `translate(${dx * r}px, ${dy * r}px)`;
      S.v = shapeStick(dx, dy);
    } else if (e.pointerId === turnId) { S.yaw -= (e.clientX - lastX) * CONTROLS.turn.perPx; lastX = e.clientX; }
  });
  const up = (e) => {
    if (e.pointerId === stickId) { stickId = null; stick.style.display = 'none'; knob.style.transform = ''; S.v = { x: 0, y: 0, m: 0 }; }
    if (e.pointerId === turnId) turnId = null;
  };
  addEventListener('pointerup', up); addEventListener('pointercancel', up);
  addEventListener('keydown', (e) => { S.keys.add(e.key.toLowerCase()); if (e.key === ' ' || e.key === 'e') fire(0); if (e.key === 'c') toggleCam(); if (e.key === 'q') useItem(); });
  addEventListener('keyup', (e) => S.keys.delete(e.key.toLowerCase()));

  const fire = (i) => { const n = S.options[i]; if (n && !n.disabled) onAct(actionOf(n)); };
  const useItem = () => { if (S.item) onAct({ type: 'use_item', itemId: S.item }); };
  const toggleCam = () => { S.mode = nextCam(S.mode); cam.textContent = CONTROLS.camLabels[S.mode]; onCam?.(S.mode); };
  act.addEventListener('pointerdown', (e) => { e.preventDefault(); fire(0); });
  item.addEventListener('pointerdown', (e) => { e.preventDefault(); useItem(); });
  cam.addEventListener('pointerdown', (e) => { e.preventDefault(); toggleCam(); });

  let lastKey = '';
  return {
    get yaw() { return S.yaw; },
    get mode() { return S.mode; },
    /** per frame: turn with keys, return the sim move */
    frame(dt) {
      const k = S.keys; let v = S.v;
      if (stickId === null) {
        const x = (k.has('d') || k.has('arrowright') ? 1 : 0) - (k.has('a') || k.has('arrowleft') ? 1 : 0);
        const y = (k.has('s') || k.has('arrowdown') ? 1 : 0) - (k.has('w') || k.has('arrowup') ? 1 : 0);
        const m = Math.hypot(x, y); v = m ? { x: x / m, y: y / m, m: 1 } : { x: 0, y: 0, m: 0 };
      }
      if (k.has('j')) S.yaw += CONTROLS.turn.keys * dt; if (k.has('l')) S.yaw -= CONTROLS.turn.keys * dt;
      return stickToWorld(v, S.yaw);
    },
    /** refresh the buttons from the sim's nearby() and the player's item */
    update(player, nearby) {
      S.options = [...(nearby ?? [])].sort((a, b) => !!a.disabled - !!b.disabled); S.item = player.item ?? null;
      const key = S.options.map(labelOf).join('|') + '#' + S.item;
      if (key === lastKey) return; lastKey = key;
      act.textContent = S.options.length ? labelOf(S.options[0]) : '—';
      act.classList.toggle('off', !S.options.length || !!S.options[0].disabled);
      item.textContent = S.item ? String(S.item).replace(/_/g, ' ') : 'No item';
      more.replaceChildren(...S.options.slice(1, 5).map((n, i) => { const b = document.createElement('button'); b.textContent = labelOf(n); b.disabled = !!n.disabled; b.style.opacity = n.disabled ? 0.45 : 1; b.onpointerdown = (e) => { e.preventDefault(); fire(i + 1); }; return b; }));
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

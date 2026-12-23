// The pause sheet: one ❚❚ button opens it and the game stops (main.js stops calling sim.tick). Resume, the objectives
// (the full list lives here; the HUD shows only the current goal), the controls card
// (the pad's four arms and the stick drawn exactly as in game, with their words) and the camera settings.
import { CONTROLS } from './controls.js';
import { drawPad, drawStick } from './pad_draw.js';
import { objectiveLines } from './hud.js';
import { sideWords } from './flick_pad.js';

import { TOWN_ROOM_NAMES } from '../town/town_rooms.js';
export const PAUSE = {
  title: 'Paused',
  resume: 'Resume',
  objectivesTitle: 'Objectives',
  controlsTitle: 'Controls',
  stickLine: 'Right thumb steers. Left thumb flicks anywhere off the stick.',
  dragLine: 'Drag slowly off the stick to turn the camera.',
  gunLine: 'With a gun out, tap where you want to shoot. The camera button changes the view.',
  notesTitle: 'What you have heard', areasTitle: 'Your clothes get you into',
  areaNames: { tribunal_room: 'Tribunal', holding_cell: 'Cells', jail_office: 'Jail office', kitchen: 'Kitchen', dining_room: 'Dining room', balcony: 'Balcony', telegraph_office: 'Telegraph office', barracks: 'Barracks', card_room: 'Card room', general_quarters: "General's quarters", ...TOWN_ROOM_NAMES },
  cameraTitle: 'Camera',
  adjust: 'Adjust camera…',
  turnLabel: 'Turn speed',
  autoLabel: 'Auto camera',
  payoffLabel: 'Accident close-ups',
  sideLabel: 'Stick on the left',
  turnRange: [0.4, 2, 0.1],
  speedTitle: 'Speed',
  speeds: [1, 2, 4], // game speed multipliers offered; 1 is normal
  speedLabel: (n) => `${n}×`,
  rewindTitle: 'Rewind (testing)',
  rewindBack: [{ label: 'Back 10 s', seconds: 10 }, { label: 'Back 1 min', seconds: 60 }],
  rewindScrub: 'Scrub',
  uatParam: 'uat', // ?uat=1 turns the rewind controls on
  cardWidthPx: 400, // the controls card's drawing is laid out this wide and scaled down to fit
};

const css = `
#pause{position:fixed;inset:0;background:rgba(20,13,8,.78);display:none;align-items:center;justify-content:center;pointer-events:auto;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;color:#f6ead0;z-index:5}
#pause .card{width:min(92vw,420px);max-height:92vh;overflow:auto;background:#3b2a1d;border:2px solid #c9a74a;border-radius:16px;padding:16px;box-shadow:0 10px 40px rgba(0,0,0,.5);box-sizing:border-box}
#pause h1{margin:0 0 10px;font:700 24px Georgia,serif;color:#f2d04a}
#pause h2{margin:14px 0 6px;font:600 14px -apple-system,sans-serif;text-transform:uppercase;letter-spacing:1px;opacity:.85}
#pause .resume{width:100%;padding:12px;border-radius:12px;border:0;background:#c9a74a;color:#2a1d14;font:700 16px -apple-system,sans-serif}
#pause canvas{display:block;width:100%;height:170px;background:linear-gradient(#5b7a4a,#3d5232);border-radius:12px}
#pause .objs div{font-size:13px;line-height:1.5}#pause .objs .done{opacity:.6;text-decoration:line-through}#pause .objs .failed{opacity:.6;color:#e9a196}
#pause p{margin:6px 0 0;font-size:13px;opacity:.9}
#pause .cams{display:flex;gap:6px;flex-wrap:wrap;margin-top:6px}
#pause .cams button{flex:1 1 30%;padding:9px 4px;border-radius:10px;border:1px solid #c9a74a;background:transparent;color:#f6ead0;font:600 13px -apple-system,sans-serif}
#pause .cams button.on{background:#c9a74a;color:#2a1d14}
#pause label{display:flex;align-items:center;gap:10px;margin-top:10px;font-size:13px}
#pause input[type=range]{flex:1}
#pause input[type=checkbox]{width:20px;height:20px;accent-color:#c9a74a}
`;

/** Is the rewind (testing) section on? Only with ?uat=1 in the page's query string. Pure. */
export function uatOn(search, C = PAUSE) { return new URLSearchParams(search ?? '').get(C.uatParam) === '1'; }
/** The sim second to rewind to: `back` seconds before now, never before 0. Pure. */
export function rewindTarget(nowSec, back) { return Math.max(0, Math.round((nowSec - back) * 100) / 100); }

/** Build the sheet. Returns { open(), close(), get open() }. */
export function createPause(host, { info, onResume, controls, cams, objectives, speed, rewind, payoffs }, C = PAUSE) {
  const style = document.createElement('style'); style.textContent = css; document.head.appendChild(style);
  const root = Object.assign(document.createElement('div'), { id: 'pause', className: 'sheet' });
  root.innerHTML = `<div class="card"><h1>${C.title}</h1><button class="resume">${C.resume}</button>
    <h2>${C.objectivesTitle}</h2><div class="objs"></div>
    <h2>${C.controlsTitle}</h2><canvas></canvas><p class="stickline"></p><p>${C.dragLine}</p><p>${C.gunLine}</p>
    <h2>${C.areasTitle}</h2><div class="objs areas"></div><h2 class="nt">${C.notesTitle}</h2><div class="objs notes"></div>
    <h2>${C.cameraTitle}</h2><div class="cams"></div><div class="cams"><button class="adjust">${C.adjust}</button></div>
    <h2>${C.speedTitle}</h2><div class="cams speeds"></div>
    ${rewind ? `<h2>${C.rewindTitle}</h2><div class="cams rewinds"></div><label class="scrub">${C.rewindScrub}<input type="range" min="0" max="0" step="1" value="0"><span class="at"></span></label>` : ''}
    <label class="auto"><input type="checkbox"> ${C.autoLabel}</label>
    ${payoffs ? `<label class="payoffs"><input type="checkbox"> ${C.payoffLabel}</label>` : ''}
    <label class="side"><input type="checkbox"> ${C.sideLabel}</label>
    <label>${C.turnLabel}<input type="range" min="${C.turnRange[0]}" max="${C.turnRange[1]}" step="${C.turnRange[2]}" value="${CONTROLS.turn.scale}"></label></div>`;
  host.appendChild(root);
  const card = root.querySelector('canvas'), camRow = root.querySelector('.cams');
  let isOpen = false;
  const objs = root.querySelector('.objs');
  const markInfo = () => { const s = info?.(); if (!s) return; const line = (t, c) => Object.assign(document.createElement('div'), { textContent: t, className: c ?? '' }); root.querySelector('.areas').replaceChildren(...(s.areas ?? []).map((a) => line(`${a.ok ? '✓' : '✗'} ${C.areaNames[a.room] ?? a.room}`, a.ok ? '' : 'failed'))); root.querySelector('.notes').replaceChildren(...(s.notes ?? []).map((t) => line(`• ${t}`))); root.querySelector('.nt').style.display = s.notes?.length ? '' : 'none'; root.querySelector('.stickline').textContent = sideWords(C.stickLine, controls.side); };
  const markObjs = () => objs.replaceChildren(...objectiveLines(objectives?.() ?? []).map((o) => Object.assign(document.createElement('div'), { className: o.status, textContent: o.text })));
  // the presets and every saved Custom view (3D_engine camera views, via main.js); the current one highlighted
  const markCam = () => camRow.replaceChildren(...cams.list().map((c) => { const b = Object.assign(document.createElement('button'), { textContent: c.label, className: c.on ? 'on' : '' }); b.onclick = () => { cams.pick(c.id); markCam(); }; return b; }));
  // game speed: 1x, 2x, 4x (the page scales the time it feeds the sim)
  const speedRow = root.querySelector('.speeds');
  const markSpeed = () => speedRow.replaceChildren(...C.speeds.map((n) => { const b = Object.assign(document.createElement('button'), { textContent: C.speedLabel(n), className: speed?.get() === n ? 'on' : '' }); b.onclick = () => { speed?.set(n); markSpeed(); }; return b; }));
  // rewind (?uat=1 only): back 10 s, back 1 min, and a scrubber over the run so far
  const scrub = rewind ? root.querySelector('.scrub input') : null, scrubAt = rewind ? root.querySelector('.scrub .at') : null;
  const markScrub = () => { if (!rewind) return; const t = Math.floor(rewind.now()); scrub.max = String(t); scrub.value = String(t); scrubAt.textContent = `${t} s`; };
  if (rewind) {
    root.querySelector('.rewinds').replaceChildren(...C.rewindBack.map((r) => { const b = Object.assign(document.createElement('button'), { textContent: r.label }); b.onclick = () => { rewind.to(rewindTarget(rewind.now(), r.seconds)); markScrub(); markObjs(); }; return b; }));
    scrub.addEventListener('input', () => { scrubAt.textContent = `${scrub.value} s`; });
    scrub.addEventListener('change', () => { rewind.to(Number(scrub.value)); markScrub(); markObjs(); });
  }
  root.querySelector('.adjust').addEventListener('click', () => cams.adjust());
  root.querySelector('input[type=range]').addEventListener('input', (e) => { CONTROLS.turn.scale = Number(e.target.value); });
  root.querySelector('.resume').addEventListener('click', () => api.close());
  const auto = root.querySelector('.auto input'); auto.addEventListener('change', () => controls.setAutoCam(auto.checked));
  const close = root.querySelector('.payoffs input'); close?.addEventListener('change', () => payoffs?.set(close.checked));
  const side = root.querySelector('.side input'); side.addEventListener('change', () => { controls.setSide(side.checked ? 'stickLeft' : 'stickRight'); drawCard(); });
  function drawCard() {
    const dpr = Math.min(2, devicePixelRatio || 1), w = card.clientWidth, h = card.clientHeight;
    card.width = Math.round(w * dpr); card.height = Math.round(h * dpr);
    const x = card.getContext('2d'); if (!x) return;
    const k = Math.min(1, w / C.cardWidthPx), lw = w / k, lh = h / k; // drawn at the game's size, shrunk to fit a narrow card
    x.setTransform(dpr * k, 0, 0, dpr * k, 0, 0);
    const ready = { up: true, down: true, left: true, right: true };
    const left = controls.side === 'stickLeft'; // drawn on the sides they are on
    drawPad(x, { x: lw * (left ? 0.63 : 0.37), y: lh / 2 }, { ready, labels: true });
    drawStick(x, { x: lw * (left ? 0.17 : 0.83), y: lh / 2 - 8 }, null, { label: 'Steer' });
  }
  const api = {
    get isOpen() { return isOpen; },
    open() { if (isOpen) return; isOpen = true; root.style.display = 'flex'; auto.checked = controls.autoCam; if (close && payoffs) close.checked = payoffs.on; side.checked = controls.side === 'stickLeft'; markObjs(); markInfo(); markSpeed(); markScrub(); markCam(); drawCard(); },
    close() { if (!isOpen) return; isOpen = false; root.style.display = 'none'; onResume?.(); },
    toggle() { isOpen ? api.close() : api.open(); },
    /** hide the sheet but stay paused (the camera Adjust mode shows the game behind it) */
    hide() { root.style.display = 'none'; isOpen = false; },
  };
  return api;
}

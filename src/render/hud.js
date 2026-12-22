// The HUD: clock (time until the truck leaves), alert state, objectives, log lines, health, and the end screen with
// the score. Reads the sim's state only. Pure formatting helpers are exported for tests; createHud() is the DOM.
import { PAD, STICK, controlSpots } from './flick_pad.js';
import { mountTimelineStrip } from '../../vendor/3d_engine/timeline_strip.js';

export const HUD = {
  lengthMin: 20,
  logSeconds: 4, // how long a log line stays (it fades out over its last second)
  logFadeSeconds: 1,
  logMax: 3, // lines at once
  logChars: 160, // a line longer than this is cut with …; anything shorter wraps onto more lines
  logGapPx: 14, // clear space between the top of the pad's ring and the lowest log line
  logWidthFrac: 0.6, // widest the log gets, as a share of the screen width (stays left of the camera button)
  logMarginPx: 8, // least distance from the screen's left edge
  goalSeconds: 4, // the current goal shows this long under the clock at the start and whenever an objective changes
  alerts: {
    calm: { label: 'Calm', color: '#7f9a4a' },
    suspicious: { label: 'Suspicious', color: '#e0a83a' },
    search: { label: 'Searching', color: '#d9722e' },
    combat: { label: 'Combat!', color: '#c9302c' },
  },
  // the alert in stages (state.stage), what the pill says when the sim gives one
  stages: { calm: null, suspicious: { label: 'Suspicious', color: '#e0a83a' }, hunting: { label: 'Hunting you', color: '#d9722e' }, lockdown: { label: 'Lockdown', color: '#c9302c' } },
  status: { open: '○', done: '✓', failed: '✗' },
  scoreLabels: {
    take_general: 'Took down the general', free_prisoner: 'Freed your comrade', take_pompa: 'Took down Colonel Pompa', take_ruffo: 'Took down Colonel Ruffo',
    nonTargetKilled: 'Bystanders killed', nonTargetKnockedOut: 'Bystanders knocked out', alarms: 'Alarms raised', bodiesFound: 'Bodies found',
    shots: 'Shots fired', accidents: 'Accidents staged',
  },
  // an objective's own label, put in the past tense for the score list: [pattern, replacement]
  pastTense: [[/^Take down /i, 'Took down '], [/^Free /i, 'Freed ']],
  freedLabel: 'Freed your comrade', // free_prisoner's label is a plan ("before the execution"), so the score uses this
  // the end title: over.result first (the sim says "complete" once the general is down), else the reason the run ended
  resultTitles: { complete: 'Mission complete' },
  hiding: 'Hidden. Push the stick to come out.',
  recapTitle: 'How it went',
  recapMax: 6, // lines shown on the end card
  endTitleFallback: 'Mission over',
  endTitles: { exfil: 'You slipped away', truck_departed: 'The truck has left', player_killed: 'Caught' },
};

/** The end screen's title: from over.result when the sim gives one, else from over.reason. Pure. */
export function endTitle(over, C = HUD) { return C.resultTitles[over?.result] ?? C.endTitles[over?.reason] ?? C.endTitleFallback; }
/** The recap lines for the end card (over.recap: [{ min, kind, text }]), oldest first; [] when the sim gives none. Pure. */
export function recapLines(over, C = HUD) {
  const r = Array.isArray(over?.recap) ? over.recap : [];
  return r.map((e) => (typeof e === 'string' ? { text: e } : e)).filter((e) => e?.text).slice(0, C.recapMax).map((e) => ({ min: e.min, kind: e.kind ?? '', text: String(e.text) }));
}
/** The prompt line (state.prompt, for example "Slip away") as text, or '' when absent. It may be a string or { text }. Pure. */
export function promptText(s) { const p = s?.prompt; return String(typeof p === 'string' ? p : p?.text ?? '').trim(); }

/** Minutes left until the truck leaves, as m:ss. */
export function clockText(clockMin, C = HUD) {
  const left = Math.max(0, C.lengthMin - clockMin), s = Math.floor(left * 60 + 1e-6);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}
/** Objectives in the order the mission wants them: the general first, then the prisoner, then the officers. */
export function orderObjectives(list) {
  const rank = (o) => (/general/.test(o.id) ? 0 : /prisoner/.test(o.id) ? 1 : o.primary ? 2 : 3);
  return [...list].sort((a, b) => rank(a) - rank(b));
}
/** The one goal the HUD shows: the first open primary objective in mission order (else the first open one), or null. */
export function currentGoal(list) {
  const os = orderObjectives(list ?? []).filter((o) => o.status === 'open');
  return os.find((o) => o.primary) ?? os[0] ?? null;
}
/** A log line, cut only when absurdly long (the HUD wraps the rest). */
export function shortLine(t, C = HUD) { const s = String(t ?? '').trim(); return s.length > C.logChars ? `${s.slice(0, C.logChars - 1).trimEnd()}…` : s; }
/** Where the log sits for a w x h screen: above the flick pad (left aligned with its ring), never over the action. Px, CSS bottom/left. Pure. */
export function logSpot(w, h, C = HUD, spots = controlSpots(w, h), P = PAD) {
  const left = Math.max(C.logMarginPx, spots.pad.x - P.outerR);
  return { left, bottom: Math.round(h - (spots.pad.y - P.outerR) + C.logGapPx), maxWidth: Math.round(Math.min(C.logWidthFrac * w, w - left - C.logMarginPx)) };
}
/** The spots the log sits over: whichever control is on the left of the screen (the stick when it is on the left). Pure. */
export function leftSpots(w, h, side) { const s = side ? controlSpots(w, h, side) : controlSpots(w, h); return side === 'stickLeft' ? { ...s, pad: s.stick } : s; }
/** Which log entries ([{ at }] in ms) show at `now`, with their opacity: the newest logMax, each for logSeconds, fading over the last logFadeSeconds. Pure. */
export function logVisible(entries, now, C = HUD) {
  return entries.slice(-C.logMax).filter((e) => now - e.at <= C.logSeconds * 1000).map((e) => ({ ...e, opacity: now - e.at > (C.logSeconds - C.logFadeSeconds) * 1000 ? 0 : 1 }));
}
/** The alert pill shows only when the town is not calm (it is the warning). */
export function alertShown(alert) { return !!alert && alert !== 'calm'; }
/** Objective lines for the pause sheet: '✓ label', in mission order. */
export function objectiveLines(list, C = HUD) { return orderObjectives(list ?? []).map((o) => ({ status: o.status, text: `${C.status[o.status] ?? C.status.open} ${o.label}` })); }

/** One score line's label: for an objective's points, its own label in the past tense ("Took down Colonel Ruffo"). */
export function scoreLabel(key, objectives = [], C = HUD) {
  if (key === 'free_prisoner') return C.freedLabel;
  const o = (objectives ?? []).find((x) => x.id === key);
  if (o?.label) { for (const [re, to] of C.pastTense) if (re.test(o.label)) return o.label.replace(re, to); }
  return C.scoreLabels[key] ?? key.replace(/_/g, ' ');
}
/** Score lines for the end screen: [label, points] with zero lines dropped. Pass the objectives for their names. */
export function scoreLines(score, C = HUD, objectives = []) {
  return Object.entries(score?.parts ?? {}).filter(([, v]) => v).map(([k, v]) => [scoreLabel(k, objectives, C), v]);
}
const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const text = (l) => (typeof l === 'string' ? l : l?.text ?? '');

// Nothing over the middle of the screen: clock, alert and goal top centre; hearts top right under the pause button;
// log lines bottom left, above the pad.
const css = `
#hud-top{position:fixed;left:50%;transform:translateX(-50%);top:calc(6px + env(safe-area-inset-top));display:flex;flex-direction:column;align-items:center;gap:3px;pointer-events:none;font:600 12px -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;color:#f6ead0;text-shadow:0 1px 2px rgba(0,0,0,.7);max-width:52vw}
.hud-pill{background:rgba(42,29,20,.5);border-radius:10px;padding:2px 8px}
#hud-clock{font-size:14px;font-variant-numeric:tabular-nums;letter-spacing:.5px}
#hud-alert{font-size:10px;text-transform:uppercase;letter-spacing:1px;display:none}
#hud-goal{font:500 11px/1.3 -apple-system,BlinkMacSystemFont,sans-serif;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:52vw;opacity:0;transition:opacity .8s}
#hud-prompt{font:700 12px -apple-system,BlinkMacSystemFont,sans-serif;white-space:normal;text-align:center;max-width:52vw;color:#2a1d14;background:rgba(242,208,74,.92);text-shadow:none;display:none}
#hud-hp{position:fixed;right:calc(12px + env(safe-area-inset-right));top:calc(104px + env(safe-area-inset-top));font-size:11px;letter-spacing:1px;color:#e96a5a;text-shadow:0 1px 2px rgba(0,0,0,.7);pointer-events:none}
#hud-log{position:fixed;width:max-content;display:flex;flex-direction:column;align-items:flex-start;gap:2px;font:500 11px/1.3 -apple-system,BlinkMacSystemFont,sans-serif;color:#fff6e0;text-shadow:0 1px 3px rgba(0,0,0,.9);pointer-events:none}
#hud-log div{transition:opacity .8s;white-space:normal;overflow-wrap:anywhere;text-align:left;background:rgba(42,29,20,.35);border-radius:6px;padding:1px 6px}
#hud-ammo{position:fixed;right:calc(12px + env(safe-area-inset-right));top:calc(122px + env(safe-area-inset-top));font:700 11px -apple-system,BlinkMacSystemFont,sans-serif;letter-spacing:1px;color:#f6ead0;text-shadow:0 1px 2px rgba(0,0,0,.8);pointer-events:none}
#hud-aim{position:fixed;left:50%;top:50%;width:5px;height:5px;margin:-2.5px 0 0 -2.5px;border-radius:50%;background:#fff6e0;box-shadow:0 0 0 1.5px rgba(20,13,8,.6);display:none;pointer-events:none}
#hud-hurt{position:fixed;inset:0;opacity:0;z-index:-1;pointer-events:none;background:radial-gradient(ellipse at center,rgba(150,20,10,0) 45%,rgba(150,20,10,.85) 100%)}
#hud-hid{position:fixed;inset:0;opacity:0;z-index:-1;transition:opacity .35s;pointer-events:none;display:flex;align-items:flex-end;justify-content:center;padding-bottom:36vh;font:600 14px -apple-system,BlinkMacSystemFont,sans-serif;color:#f6ead0;background:radial-gradient(ellipse at center,rgba(20,13,8,.05) 25%,rgba(20,13,8,.8) 85%)}
#hud-end{position:fixed;inset:0;background:rgba(30,20,12,.88);display:none;align-items:center;justify-content:center;pointer-events:auto;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;color:#f6ead0}
#hud-end .card{width:min(88vw,380px);background:#3b2a1d;border:2px solid #c9a74a;border-radius:16px;padding:20px 18px;box-shadow:0 10px 40px rgba(0,0,0,.5)}
#hud-end h1{margin:0 0 2px;font:700 26px Georgia,"Times New Roman",serif;color:#f2d04a}
#hud-end h2{margin:0 0 14px;font:600 15px Georgia,serif;opacity:.85}
#hud-end table{width:100%;border-collapse:collapse;font-size:14px}
#hud-end td{padding:3px 0}#hud-end td:last-child{text-align:right;font-variant-numeric:tabular-nums}
#hud-end .total td{border-top:1px solid #c9a74a;padding-top:8px;font-weight:700;font-size:17px}
#hud-end button{margin-top:16px;width:100%;padding:12px;border-radius:12px;border:0;background:#c9a74a;color:#2a1d14;font:700 16px -apple-system,sans-serif}
#hud-end .card{max-height:92vh;overflow:auto;box-sizing:border-box}
#hud-end .recap{margin:12px 0 4px;font-size:13px;line-height:1.4}
#hud-end .recap h3{margin:0 0 4px;font:600 12px -apple-system,sans-serif;text-transform:uppercase;letter-spacing:1px;opacity:.8}
#hud-end .recap div{margin:2px 0;padding-left:10px;border-left:2px solid #c9a74a}
#hud-end .objs{font-size:13px;margin-bottom:10px;line-height:1.5}
`;

/** Build the HUD into host. Returns { update(state, now) }. */
export function createHud(host, { onRestart } = {}, C = HUD) {
  const style = document.createElement('style'); style.textContent = css; document.head.appendChild(style);
  const top = Object.assign(document.createElement('div'), { id: 'hud-top' });
  top.innerHTML = '<div id="hud-clock" class="hud-pill">20:00</div><div id="hud-alert" class="hud-pill"></div><div id="hud-goal" class="hud-pill"></div><div id="hud-prompt" class="hud-pill"></div>';
  const hp = Object.assign(document.createElement('div'), { id: 'hud-hp' });
  const log = Object.assign(document.createElement('div'), { id: 'hud-log' });
  const end = Object.assign(document.createElement('div'), { id: 'hud-end' });
  host.append(top, hp, log, end);
  const clock = top.querySelector('#hud-clock'), alert = top.querySelector('#hud-alert'), goal = top.querySelector('#hud-goal'), prompt = top.querySelector('#hud-prompt');
  const strip = mountTimelineStrip(top); strip.root.style.order = 1; for (const e of [alert, goal, prompt]) e.style.order = 2; // the day's thin line under the clock (3D_engine timeline_strip.js)
  const ammo = Object.assign(document.createElement('div'), { id: 'hud-ammo' }), aim = Object.assign(document.createElement('div'), { id: 'hud-aim' }), hurt = Object.assign(document.createElement('div'), { id: 'hud-hurt' }), hid = Object.assign(document.createElement('div'), { id: 'hud-hid', textContent: C.hiding }); host.append(hurt, hid, ammo, aim);
  let lastW = 0, lastH = 0, lastSide = null, lastAmmo = null, lastHid = null;
  const placeLog = (side) => { const w = innerWidth, h = innerHeight; if (w === lastW && h === lastH && side === lastSide) return; lastW = w; lastH = h; lastSide = side; const p = logSpot(w, h, C, leftSpots(w, h, side)); log.style.left = `${p.left}px`; log.style.bottom = `${p.bottom}px`; log.style.maxWidth = `${p.maxWidth}px`; };
  const lines = []; let lastObj = null, goalAt = -Infinity, lastClock = '', lastAlert = '', lastHp = -1, lastPrompt = null, ended = false;
  return {
    update(s, now, { side = undefined, first = false } = {}) {
      if (s.timeline) strip.update(s.clockMin, s.timeline);
      const gun = s.over ? null : s.player.gun, at = gun?.drawn ? `${gun.gun === 'pistol' ? 'Pistol' : 'Rifle'}  ${'▮'.repeat(gun.rounds)}${gun.rounds ? '' : 'empty'}` : ''; if (at !== lastAmmo) { ammo.textContent = at; lastAmmo = at; }
      aim.style.display = gun?.drawn && first ? 'block' : 'none'; hurt.style.opacity = s.player.hurtAgo < 0.6 ? 0.75 * (1 - s.player.hurtAgo / 0.6) : s.player.hp === 1 ? 0.28 : 0;
      if (!!s.player.hiding !== lastHid) { lastHid = !!s.player.hiding; hid.style.opacity = lastHid ? 1 : 0; }
      const ct = clockText(s.clockMin, C);
      if (ct !== lastClock) { clock.textContent = ct; lastClock = ct; }
      const st = s.stage ?? s.alert; if (st !== lastAlert) { const a = C.stages[st] ?? C.alerts[st] ?? C.alerts.calm; alert.textContent = a.label; alert.style.background = a.color; alert.style.display = alertShown(st) ? 'block' : 'none'; lastAlert = st; }
      if (s.player.hp !== lastHp) { hp.textContent = '♥'.repeat(Math.max(0, s.player.hp)); lastHp = s.player.hp; }
      const pt = promptText(s);
      if (pt !== lastPrompt) { prompt.textContent = pt; prompt.style.display = pt ? 'block' : 'none'; lastPrompt = pt; }
      const key = (s.objectives ?? []).map((o) => o.id + o.status).join();
      if (key !== lastObj) { const g = currentGoal(s.objectives); goal.textContent = g ? g.label : ''; lastObj = key; goalAt = now; } // shows again whenever an objective changes
      goal.style.opacity = goal.textContent && now - goalAt < C.goalSeconds * 1000 ? 1 : 0;
      for (const l of s.log ?? []) { const t = shortLine(text(l), C); if (!t) continue; const d = document.createElement('div'); d.textContent = t; log.appendChild(d); lines.push({ d, at: now }); }
      const vis = logVisible(lines, now, C), keep = new Set(vis.map((v) => v.d));
      for (let i = lines.length - 1; i >= 0; i--) if (!keep.has(lines[i].d)) lines.splice(i, 1)[0].d.remove();
      for (const v of vis) v.d.style.opacity = v.opacity;
      placeLog(side);
      if (s.over && !ended) {
        ended = true;
        const sc = s.over.score ?? {}, rows = scoreLines(sc, C, s.over.objectives ?? s.objectives).map(([k, v]) => `<tr><td>${k}</td><td>${v > 0 ? '+' : ''}${v}</td></tr>`).join('');
        const objs = orderObjectives(s.over.objectives ?? s.objectives ?? []).map((o) => `${C.status[o.status]} ${o.label}`).join('<br>');
        const rc = recapLines(s.over, C).map((e) => `<div>${esc(e.text)}</div>`).join('');
        const recap = rc ? `<div class="recap"><h3>${C.recapTitle}</h3>${rc}</div>` : '';
        end.innerHTML = `<div class="card"><h1>${endTitle(s.over, C)}</h1><h2>${sc.rating ?? ''} · minute ${Math.floor(s.over.minute ?? s.clockMin)}</h2><div class="objs">${objs}</div>${recap}<table>${rows}<tr class="total"><td>Score</td><td>${sc.total ?? 0}</td></tr></table><button>Play again</button></div>`;
        end.style.display = 'flex';
        end.querySelector('button').addEventListener('click', () => onRestart?.());
      }
    },
  };
}

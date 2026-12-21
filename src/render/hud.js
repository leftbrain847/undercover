// The HUD: clock (time until the truck leaves), alert state, objectives, log lines, health, and the end screen with
// the score. Reads the sim's state only. Pure formatting helpers are exported for tests; createHud() is the DOM.
export const HUD = {
  lengthMin: 20,
  logSeconds: 6, // how long a log line stays
  logMax: 4,
  alerts: {
    calm: { label: 'Calm', color: '#7f9a4a' },
    suspicious: { label: 'Suspicious', color: '#e0a83a' },
    search: { label: 'Searching', color: '#d9722e' },
    combat: { label: 'Combat!', color: '#c9302c' },
  },
  status: { open: '○', done: '✓', failed: '✗' },
  scoreLabels: {
    kill_general: 'General eliminated', free_prisoner: 'Comrade freed', kill_colonel: 'Colonel eliminated', kill_major: 'Major eliminated',
    nonTargetKilled: 'Bystanders killed', nonTargetKnockedOut: 'Bystanders knocked out', alarms: 'Alarms raised', bodiesFound: 'Bodies found',
    shots: 'Shots fired', accidents: 'Accidents staged',
  },
  endTitles: { exfil: 'You slipped away', truck_departed: 'The truck has left', player_killed: 'Caught' },
};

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
/** Score lines for the end screen: [label, points] with zero lines dropped. */
export function scoreLines(score, C = HUD) {
  return Object.entries(score?.parts ?? {}).filter(([, v]) => v).map(([k, v]) => [C.scoreLabels[k] ?? k.replace(/_/g, ' '), v]);
}
const text = (l) => (typeof l === 'string' ? l : l?.text ?? '');

const css = `
#hud-top{position:fixed;left:0;right:0;top:0;padding:calc(8px + env(safe-area-inset-top)) 12px 8px calc(112px + env(safe-area-inset-left));display:flex;flex-wrap:wrap;gap:8px;align-items:flex-start;justify-content:space-between;pointer-events:none;font:600 13px -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;color:#f6ead0;text-shadow:0 1px 2px rgba(0,0,0,.6)}
.hud-pill{background:rgba(42,29,20,.72);border-radius:12px;padding:6px 10px}
#hud-clock{font-size:20px;font-variant-numeric:tabular-nums;letter-spacing:.5px}
#hud-clock small{display:block;font-size:10px;font-weight:500;opacity:.8;letter-spacing:0}
#hud-alert{font-size:14px;text-transform:uppercase;letter-spacing:1px;transition:background .3s}
#hud-hp{font-size:14px;letter-spacing:2px;color:#e96a5a}
#hud-obj{position:fixed;left:12px;top:calc(var(--map-h, 0px) + 16px + env(safe-area-inset-top));max-width:62vw;font:500 12px/1.35 -apple-system,BlinkMacSystemFont,sans-serif;color:#f6ead0;pointer-events:auto}
@media (orientation:landscape){#hud-obj{left:calc(112px + env(safe-area-inset-left));top:calc(64px + env(safe-area-inset-top));max-width:46vw}}
#hud-obj div{background:rgba(42,29,20,.62);border-radius:8px;padding:3px 8px;margin-bottom:3px}
#hud-obj .done{opacity:.6;text-decoration:line-through}
#hud-obj .failed{opacity:.6;color:#e9a196}
#hud-obj.min div:not(:first-child){display:none}
#hud-log{position:fixed;left:12px;right:140px;bottom:calc(196px + env(safe-area-inset-bottom));font:500 13px/1.35 -apple-system,BlinkMacSystemFont,sans-serif;color:#fff6e0;text-shadow:0 1px 3px rgba(0,0,0,.9);pointer-events:none}
#hud-log div{transition:opacity .6s}
#hud-end{position:fixed;inset:0;background:rgba(30,20,12,.88);display:none;align-items:center;justify-content:center;pointer-events:auto;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;color:#f6ead0}
#hud-end .card{width:min(88vw,380px);background:#3b2a1d;border:2px solid #c9a74a;border-radius:16px;padding:20px 18px;box-shadow:0 10px 40px rgba(0,0,0,.5)}
#hud-end h1{margin:0 0 2px;font:700 26px Georgia,"Times New Roman",serif;color:#f2d04a}
#hud-end h2{margin:0 0 14px;font:600 15px Georgia,serif;opacity:.85}
#hud-end table{width:100%;border-collapse:collapse;font-size:14px}
#hud-end td{padding:3px 0}#hud-end td:last-child{text-align:right;font-variant-numeric:tabular-nums}
#hud-end .total td{border-top:1px solid #c9a74a;padding-top:8px;font-weight:700;font-size:17px}
#hud-end button{margin-top:16px;width:100%;padding:12px;border-radius:12px;border:0;background:#c9a74a;color:#2a1d14;font:700 16px -apple-system,sans-serif}
#hud-end .objs{font-size:13px;margin-bottom:10px;line-height:1.5}
`;

/** Build the HUD into host. Returns { update(state, now) }. */
export function createHud(host, { onRestart } = {}, C = HUD) {
  const style = document.createElement('style'); style.textContent = css; document.head.appendChild(style);
  const top = Object.assign(document.createElement('div'), { id: 'hud-top' });
  top.innerHTML = '<div id="hud-clock" class="hud-pill">20:00<small>until the truck leaves</small></div><div id="hud-alert" class="hud-pill">Calm</div><div id="hud-hp" class="hud-pill"></div>';
  const obj = Object.assign(document.createElement('div'), { id: 'hud-obj', className: 'hud-hit' });
  const log = Object.assign(document.createElement('div'), { id: 'hud-log' });
  const end = Object.assign(document.createElement('div'), { id: 'hud-end' });
  host.append(top, obj, log, end);
  obj.addEventListener('pointerdown', () => obj.classList.toggle('min'));
  const clock = top.querySelector('#hud-clock'), alert = top.querySelector('#hud-alert'), hp = top.querySelector('#hud-hp');
  const lines = []; let lastObj = '', lastClock = '', lastAlert = '', lastHp = -1, ended = false;
  return {
    update(s, now) {
      const ct = clockText(s.clockMin, C);
      if (ct !== lastClock) { clock.firstChild.nodeValue = ct; lastClock = ct; }
      if (s.alert !== lastAlert) { const a = C.alerts[s.alert] ?? C.alerts.calm; alert.textContent = a.label; alert.style.background = a.color; lastAlert = s.alert; }
      if (s.player.hp !== lastHp) { hp.textContent = '♥'.repeat(Math.max(0, s.player.hp)); lastHp = s.player.hp; }
      const os = orderObjectives(s.objectives ?? []), key = os.map((o) => o.id + o.status).join();
      if (key !== lastObj) { obj.replaceChildren(...os.map((o) => { const d = document.createElement('div'); d.className = o.status; d.textContent = `${C.status[o.status] ?? '○'} ${o.label}`; return d; })); lastObj = key; }
      for (const l of s.log ?? []) { const d = document.createElement('div'); d.textContent = text(l); log.appendChild(d); lines.push({ d, at: now }); }
      while (lines.length > C.logMax) lines.shift().d.remove();
      while (lines.length && now - lines[0].at > C.logSeconds * 1000) lines.shift().d.remove();
      for (const l of lines) l.d.style.opacity = now - l.at > (C.logSeconds - 1) * 1000 ? 0 : 1;
      if (s.over && !ended) {
        ended = true;
        const sc = s.over.score ?? {}, rows = scoreLines(sc, C).map(([k, v]) => `<tr><td>${k}</td><td>${v > 0 ? '+' : ''}${v}</td></tr>`).join('');
        const objs = orderObjectives(s.over.objectives ?? s.objectives ?? []).map((o) => `${C.status[o.status]} ${o.label}`).join('<br>');
        end.innerHTML = `<div class="card"><h1>${C.endTitles[s.over.reason] ?? 'Mission over'}</h1><h2>${sc.rating ?? ''} · minute ${Math.floor(s.over.minute ?? s.clockMin)}</h2><div class="objs">${objs}</div><table>${rows}<tr class="total"><td>Score</td><td>${sc.total ?? 0}</td></tr></table><button>Play again</button></div>`;
        end.style.display = 'flex';
        end.querySelector('button').addEventListener('click', () => onRestart?.());
      }
    },
  };
}

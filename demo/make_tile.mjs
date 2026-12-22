#!/usr/bin/env node
// Films a few seconds of real play in the public page and packs them into demo/tile.html, the page the homepage photographs and
// films for this game's tile (index_engine tools/build_showcase.py, DEMO_PAGE). The game itself takes too long to load there: the
// picture came out as the loading screen. Run again after the look changes:  node demo/make_tile.mjs [live/Undercover.html]
// Playwright and Chrome come from the environment (PLAYWRIGHT, CHROME), as in scripts/uat_start_check.mjs.
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { writeFileSync } from 'node:fs';

export const TILE = {
  viewport: { width: 390, height: 640 }, scale: 2, // the homepage's own picture size
  fps: 12, frames: 66, substeps: 3, stillFrame: 17, // the still is the tackle
  stillMs: 5000, // the still holds this long, so the picture is always it; demo/clip.json starts filming after it
  guard: 'patrol_2', atSec: 22, behindM: 3.6, sideM: 0.35, away: { x: 86.2, z: 28.7 },
  tackleWithinM: 1.5, gunAfter: 6, fireAfter: 16, aim: { x: 195, y: 235 }, push: 46, flick: 50, // stick, pad and tap, in px
  quality: { still: 0.86, clip: 0.66 }, loadTimeoutMs: 180000,
};

const here = dirname(fileURLToPath(import.meta.url)), src = process.argv[2] ?? resolve(here, '../live/Undercover.html');
const { chromium } = await import(process.env.PLAYWRIGHT ?? '/opt/npm-tools/node_modules/playwright/index.mjs');
const b = await chromium.launch({ executablePath: process.env.CHROME ?? '/usr/bin/google-chrome', args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await (await b.newContext({ viewport: TILE.viewport, deviceScaleFactor: TILE.scale, isMobile: true, hasTouch: true })).newPage();
const errs = []; p.on('pageerror', (e) => errs.push(e.message));
// once filming, the page's clock moves only when told to, so every frame is evenly spaced however slowly it draws
await p.addInitScript(() => {
  const now0 = performance.now.bind(performance), raf0 = requestAnimationFrame.bind(window); let on = false, t = 0, q = [], id = 1e6;
  performance.now = () => (on ? t : now0());
  window.requestAnimationFrame = (f) => { if (!on) return raf0((x) => (on ? q.push(f) : f(x))); q.push(f); return ++id; };
  window.film = { start() { t = now0(); on = true; }, step(ms) { t += ms; const r = q; q = []; for (const f of r) f(t); } };
});
await p.goto('file://' + resolve(src) + '#uat');
await p.waitForFunction(() => globalThis.undercoverDebug?.ready, null, { timeout: TILE.loadTimeoutMs });
await p.waitForTimeout(1500); await p.evaluate(() => film.start()); await p.waitForTimeout(1500);

const cdp = await p.context().newCDPSession(p);
const touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 1 }] });
const step = (ms, k = 1) => p.evaluate(([m, n]) => { for (let i = 0; i < n; i++) film.step(m / n); }, [ms, k]);
const at = await p.evaluate(() => undercoverDebug.controls.places);
const flick = async (dx, dy) => { const { x, y } = at.pad; await touch('touchStart', x, y); await touch('touchMove', x + dx / 2, y + dy / 2); await touch('touchMove', x + dx, y + dy); await touch('touchEnd'); };
// the scene: behind a guard on his round across the plaza
await p.evaluate((C) => {
  const d = undercoverDebug, s = d.sim; s.teleport(C.away); for (let i = 0; i < C.atSec * 10; i++) s.tick(0.1);
  const g = s.state.people.find((q) => q.id === C.guard), h = g.heading;
  s.teleport({ x: g.x - Math.sin(h) * C.behindM - Math.cos(h) * C.sideM, z: g.z - Math.cos(h) * C.behindM }); d.controls.setYaw(h + Math.PI);
}, TILE);
for (let i = 0; i < 14; i++) await step(33);
const info = () => p.evaluate((C) => { const d = undercoverDebug, s = d.sim.state, g = s.people.find((q) => q.id === C.guard); return { d: Math.hypot(g.x - s.player.x, g.z - s.player.z), can: d.sim.nearby().map((a) => a.type), busy: !!s.player.busy }; }, TILE);

const shots = []; let phase = 'walk', since = 0;
await touch('touchStart', at.stick.x, at.stick.y);
for (let f = 0; f < TILE.frames; f++) {
  const i = await info();
  if (phase === 'walk') {
    await touch('touchMove', at.stick.x, at.stick.y - TILE.push);
    if (i.can.includes('knockout') && i.d < TILE.tackleWithinM) { await touch('touchEnd'); await flick(0, -TILE.flick); phase = 'tackle'; since = f; }
  } else if (phase === 'tackle' && f > since + TILE.gunAfter && !i.busy && i.can.includes('take_gun')) { await flick(TILE.flick, 0); phase = 'gun'; since = f; }
  else if (phase === 'gun' && f === since + TILE.fireAfter) { await touch('touchStart', TILE.aim.x, TILE.aim.y); await touch('touchEnd'); phase = 'fired'; }
  await step(1000 / TILE.fps, TILE.substeps);
  shots.push((await p.screenshot({ type: 'png', timeout: 120000 })).toString('base64'));
}
if (phase !== 'fired' || errs.length) { console.error(`the scene didn't play out (ended at "${phase}")`, errs.slice(0, 3)); await b.close(); process.exit(1); }

// pack: one sharp still, and the clip's frames at phone size
const pk = await (await b.newContext()).newPage();
const webp = (png, scale, q) => pk.evaluate(async ([d, k, w, h, quality]) => {
  const im = new Image(); im.src = 'data:image/png;base64,' + d; await im.decode();
  const c = Object.assign(document.createElement('canvas'), { width: w * k, height: h * k }), g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(im, 0, 0, c.width, c.height);
  return c.toDataURL('image/webp', quality);
}, [png, scale, TILE.viewport.width, TILE.viewport.height, q]);
const still = await webp(shots[TILE.stillFrame], TILE.scale, TILE.quality.still), frames = [];
for (const s of shots) frames.push(await webp(s, 1, TILE.quality.clip));
await b.close();
writeFileSync(resolve(here, 'tile.html'), `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="sprint-public" content="yes"><title>Undercover: tile demo</title>
<style>html,body{margin:0;height:100%;background:#2a1d14;overflow:hidden}img{position:fixed;inset:0;width:100%;height:100%;object-fit:cover}</style></head>
<body><img id="view" alt="Undercover gameplay" src="${still}">
<script>
// Made by demo/make_tile.mjs from recorded play. The still, then the clip once, holding its last frame.
const FRAMES = ${JSON.stringify(frames)};
const view = document.getElementById('view'), images = FRAMES.map((src) => Object.assign(new Image(), { src }));
setTimeout(() => { const t0 = performance.now(); let at = -1; (function draw() {
  const i = Math.min(FRAMES.length - 1, Math.floor((performance.now() - t0) / 1000 * ${TILE.fps})); if (i !== at) view.src = images[at = i].src;
  if (i < FRAMES.length - 1) requestAnimationFrame(draw); })(); }, ${TILE.stillMs});
</script></body></html>
`);
console.log(`demo/tile.html: ${frames.length} frames`);

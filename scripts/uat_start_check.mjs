#!/usr/bin/env node
// A headless UAT any session can run: load the built page at 430x932, take a screenshot at the start and another after 3 s of
// stick-forward driven by real touch events (CDP Input.dispatchTouchEvent), and assert: the hero is roughly centred and not under
// the pad or stick, the camera is behind him (looking the way he faces), and a stick push walks him forward on screen.
//   npm run build && node scripts/uat_start_check.mjs [dist/undercover.html] [out_dir=/tmp/uat]
// Playwright and Chrome come from the environment (PLAYWRIGHT, CHROME); exit 1 when an assertion fails. Config: UAT below.
import { resolve } from 'node:path';
import { mkdirSync } from 'node:fs';

export const UAT = {
  viewport: { width: 430, height: 932 }, loadTimeoutMs: 60000, holdMs: 3000, pushPx: 45, // a stick push this far up from its centre
  centre: { xFrac: [0.3, 0.7], yFrac: [0.45, 0.88] }, // where the hero should be on screen
  minMovedM: 3, behindDot: 0.9, forwardDot: 0.7, // camera forward vs his heading; his move vs the camera's forward
  padClearPx: 24, // the hero's screen spot stays this far outside the pad and stick footprints
};

const [file = 'dist/undercover.html', out = '/tmp/uat'] = process.argv.slice(2);
const { chromium } = await import(process.env.PLAYWRIGHT ?? '/opt/npm-tools/node_modules/playwright/index.mjs');
mkdirSync(out, { recursive: true });
const b = await chromium.launch({ executablePath: process.env.CHROME ?? '/usr/bin/google-chrome', args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const ctx = await b.newContext({ viewport: UAT.viewport, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
const p = await ctx.newPage(), errs = []; p.on('pageerror', (e) => errs.push(e.message));
await p.goto('file://' + resolve(file) + '#uat');
await p.waitForFunction(() => globalThis.undercoverDebug?.ready, null, { timeout: UAT.loadTimeoutMs });
await p.waitForTimeout(800);
const snap = () => p.evaluate(() => {
  const d = globalThis.undercoverDebug, pl = d.sim.state.player, cam = d.camera, v = cam.position.clone();
  const hero = cam.position.constructor ? new cam.position.constructor(pl.x, 1.0, pl.z).project(cam) : null, yaw = d.controls.yaw;
  return { x: pl.x, z: pl.z, heading: pl.heading, yaw, sx: (hero.x * 0.5 + 0.5) * innerWidth, sy: (1 - (hero.y * 0.5 + 0.5)) * innerHeight, places: d.controls.places, w: innerWidth, h: innerHeight };
});
const a = await snap(); await p.screenshot({ path: `${out}/start.png` });
// touch: down on the stick, push up, hold, release (the stick's up is "forward" on screen)
const cdp = await ctx.newCDPSession(p), st = a.places.stick;
const touch = (type, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x: st.x, y, id: 1 }] });
await touch('touchStart', st.y); await touch('touchMove', st.y - UAT.pushPx);
for (let t = 0; t < UAT.holdMs; t += 250) { await p.waitForTimeout(250); await touch('touchMove', st.y - UAT.pushPx); }
const mid = await snap(); await p.screenshot({ path: `${out}/walked.png` }); await touch('touchEnd');
const fwd = (yaw) => ({ x: -Math.sin(yaw), z: -Math.cos(yaw) }), face = (h) => ({ x: Math.sin(h), z: Math.cos(h) });
const dot = (u, v) => u.x * v.x + u.z * v.z, moved = Math.hypot(mid.x - a.x, mid.z - a.z);
const dir = { x: (mid.x - a.x) / (moved || 1), z: (mid.z - a.z) / (moved || 1) };
const near = (c, r) => Math.hypot(a.sx - c.x, a.sy - c.y) > r + UAT.padClearPx;
const checks = [
  ['hero roughly centred horizontally', a.sx / a.w >= UAT.centre.xFrac[0] && a.sx / a.w <= UAT.centre.xFrac[1], `${(a.sx / a.w).toFixed(2)} of the width`],
  ['hero in the lower-middle of the screen', a.sy / a.h >= UAT.centre.yFrac[0] && a.sy / a.h <= UAT.centre.yFrac[1], `${(a.sy / a.h).toFixed(2)} of the height`],
  ['hero not over the pad or stick', near(a.places.pad, 70) && near(a.places.stick, 56), `hero at ${a.sx.toFixed(0)},${a.sy.toFixed(0)}`],
  ['camera is behind him (looks the way he faces)', dot(fwd(a.yaw), face(a.heading)) >= UAT.behindDot, `dot ${dot(fwd(a.yaw), face(a.heading)).toFixed(2)}`],
  ['a stick push moved him', moved >= UAT.minMovedM, `${moved.toFixed(1)} m in ${UAT.holdMs} ms`],
  ['he walked forward on screen', dot(dir, fwd(mid.yaw)) >= UAT.forwardDot, `dot ${dot(dir, fwd(mid.yaw)).toFixed(2)}`],
  ['no page errors', errs.length === 0, errs.slice(0, 2).join(' | ')],
];
let bad = 0; for (const [name, ok, info] of checks) { console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}  (${info})`); if (!ok) bad++; }
console.log(`screenshots: ${out}/start.png ${out}/walked.png`);
await b.close(); process.exit(bad ? 1 : 0);

#!/usr/bin/env node
// Measure a built page, the same way every time, so a later change can be compared with an earlier one.
// For the page: bytes over the network, time to the first playable frame, long frames while loading. For each scene: draw
// calls, triangles, textures and geometries on the GPU, and a picture. Software rendering: times only compare before with after.
//   node scripts/measure.mjs <page.html | folder> <out_dir> [--json=docs/measure/<name>.json] [--scenes=street,kitchen]
// Playwright and Chrome come from the environment (PLAYWRIGHT, CHROME). A folder is served over http on a local port.
import { createServer } from 'node:http';
import { gzipSync } from 'node:zlib';
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { basename, dirname, extname, join, resolve } from 'node:path';

export const MEASURE = {
  viewport: { width: 430, height: 932 }, loadTimeoutMs: 240000, settleMs: 1600,
  wide: { inset: 0.45, y: 1.9, lookY: 0.8, viewport: { width: 760, height: 600 } }, // the wide picture of a room: from a corner, at eye height
  // name -> the page's debug start (#at=): the game's rooms, and the street where the run starts
  scenes: { street: 'entry', gate: 'gate', plaza: 'execution_watch', tribunal: 'tribunal_room', jail: 'jail_office', hall: 'hall', kitchen: 'kitchen', dining: 'dining_room', quarters: 'general_quarters', balcony: 'balcony', telegraph: 'telegraph_office', barracks: 'barracks', cards: 'card_room' },
  types: { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.bin': 'application/octet-stream', '.glb': 'application/octet-stream' },
  gzip: new Set(['.html', '.js', '.json', '.glb', '.bin']), // what a normal host compresses on the wire
};

/** Serve a folder, compressing as a host would, and count what was sent: { url, sent(), close() }. */
export function serve(root, C = MEASURE) {
  const log = []; const cache = new Map();
  const srv = createServer((q, r) => {
    const rel = decodeURIComponent(new URL(q.url, 'http://x').pathname).replace(/\/$/, '/index.html'), f = join(root, rel);
    if (!f.startsWith(root) || !existsSync(f) || !statSync(f).isFile()) { r.writeHead(404); return r.end(); }
    const ext = extname(f), zip = C.gzip.has(ext);
    if (!cache.has(f)) { const raw = readFileSync(f); cache.set(f, zip ? gzipSync(raw) : raw); }
    const body = cache.get(f); log.push({ file: rel, bytes: body.length, at: Date.now() });
    r.writeHead(200, { 'content-type': C.types[ext] ?? 'application/octet-stream', 'content-length': body.length, 'cache-control': 'max-age=600', ...(zip ? { 'content-encoding': 'gzip' } : {}) }); r.end(body);
  });
  return new Promise((ok) => srv.listen(0, '127.0.0.1', () => ok({ url: `http://127.0.0.1:${srv.address().port}`, sent: () => log, close: () => srv.close() })));
}

async function main() {
  const args = process.argv.slice(2), flag = (k) => args.find((a) => a.startsWith(`--${k}=`))?.split('=')[1], [target, out = '/tmp/measure'] = args.filter((a) => !a.startsWith('--'));
  const C = MEASURE, page = resolve(target), dir = statSync(page).isDirectory(), root = dir ? page : dirname(page), path = dir ? '/' : `/${basename(page)}`;
  const { chromium } = await import(process.env.PLAYWRIGHT ?? '/opt/npm-tools/node_modules/playwright/index.mjs');
  mkdirSync(out, { recursive: true });
  const web = await serve(root), b = await chromium.launch({ executablePath: process.env.CHROME ?? '/usr/bin/google-chrome', args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  const want = flag('scenes')?.split(','), scenes = {};
  const ctx = await b.newContext({ viewport: C.viewport, deviceScaleFactor: 1, isMobile: true, hasTouch: true }), p = await ctx.newPage(), errs = [];
  p.on('pageerror', (e) => errs.push(e.message)); const t0 = Date.now();
  await p.addInitScript(() => { globalThis.__long = []; new PerformanceObserver((l) => { for (const e of l.getEntries()) globalThis.__long.push([Math.round(e.startTime), Math.round(e.duration)]); }).observe({ entryTypes: ['longtask'] }); });
  await p.goto(`${web.url}${path}#at=${Object.values(C.scenes)[0]}&uat`);
  await p.waitForFunction(() => globalThis.undercoverDebug?.ready, null, { timeout: C.loadTimeoutMs });
  const readyMs = Date.now() - t0, sum = (l) => l.reduce((s, e) => s + e.bytes, 0), long = await p.evaluate(() => globalThis.__long);
  const load = { readyMs, bytesToFirstPlayable: sum(web.sent()), files: web.sent().length, longestTaskMs: Math.max(0, ...long.map((l) => l[1])) };
  for (const [name, at] of Object.entries(C.scenes)) {
    if (want && !want.includes(name)) continue;
    const had = errs.length, t1 = Date.now(); await p.evaluate(() => { globalThis.__long.length = 0; delete globalThis.undercoverDebug.look; });
    await p.evaluate((k) => { const d = globalThis.undercoverDebug; d.sim.teleport(k); }, at); await p.waitForTimeout(C.settleMs); await p.waitForFunction(() => globalThis.undercoverDebug.streaming?.S.settled() ?? true, null, { timeout: 60000 }).catch(() => console.log('  still streaming'));
    await p.evaluate(() => { const c = globalThis.undercoverDebug.controls; if (globalThis.undercoverDebug.sim.state.player.room) c.setYaw(c.yaw + Math.PI); }); await p.waitForTimeout(C.settleMs); // indoors: turn from the door to face the room
    // one frame counted whole, shadow pass included
    const s = await p.evaluate(() => new Promise((ok) => { const r = globalThis.undercoverDebug.renderer, n = r.info.autoReset, now = () => ({ c: r.info.render.calls, t: r.info.render.triangles, f: r.info.render.frame }); r.info.autoReset = false; requestAnimationFrame(() => { const a = now(), k = 4; let i = 0; const next = () => { if (++i <= k) return requestAnimationFrame(next); const z = now(), m = z.f - a.f || 1; r.info.autoReset = n; ok({ draws: Math.round((z.c - a.c) / m), triangles: Math.round((z.t - a.t) / m), geometries: r.info.memory.geometries, textures: r.info.memory.textures, programs: r.info.programs?.length ?? 0, heapMB: Math.round((performance.memory?.usedJSHeapSize ?? 0) / 1048576) }); }; requestAnimationFrame(next); }); }));
    await p.screenshot({ path: `${out}/${name}.png` });
    // and the whole room from a corner at eye height
    const wide = await p.evaluate((C) => { const d = globalThis.undercoverDebug, g = d.scene.children.find((o) => o.visible && o.userData.walls); if (!g) return false; const V = d.camera.position.constructor, [w, dd] = g.userData.size ?? [8, 7], P = (x, y, z) => { const q = g.localToWorld(new V(x, y, z)); return [q.x, q.y, q.z]; }; d.look = { pos: P(w / 2 - C.inset, C.y, dd / 2 - C.inset), at: P(-w / 4, C.lookY, -dd / 4) }; return true; }, C.wide);
    if (wide) { await p.waitForTimeout(C.settleMs / 2); await p.setViewportSize(C.wide.viewport); await p.waitForTimeout(C.settleMs / 2); await p.screenshot({ path: `${out}/${name}_wide.png` }); await p.setViewportSize(C.viewport); }
    scenes[name] = { ...s, longestTaskMs: Math.max(0, ...(await p.evaluate(() => globalThis.__long)).map((l) => l[1])), errors: [...new Set(errs.slice(had))] }; void t1;
    console.log(name.padEnd(10), JSON.stringify(scenes[name]));
  }
  load.bytesAll = sum(web.sent()); const st = await p.evaluate(() => globalThis.undercoverDebug.streaming?.S.stats); if (st) { console.log('streaming', JSON.stringify(st)); load.streaming = { loads: st.loads, failed: st.failed, worstJobMs: Math.round(st.worstJobMs), slow: st.slow?.slice(0, 12) }; }
  const res = { page: basename(page), note: 'software renderer: times compare before with after, they are not phone times', viewport: C.viewport, load, scenes };
  console.log(JSON.stringify(load)); if (flag('json')) writeFileSync(flag('json'), JSON.stringify(res, null, 1) + '\n');
  await b.close(); web.close();
}
if (process.argv[1]?.endsWith('measure.mjs')) await main();

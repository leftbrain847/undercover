// J's touch rule (2026-12-21): a touch is routed once, where it starts, to the control under it (or to the camera view when it
// starts on none), and keeps that owner for its whole life. Never two owners.
import { test } from 'node:test';
import assert from 'node:assert';
import { createTouchRouter, placesNow, ownerAt, PLACES } from '../src/render/touch_route.js';
import { controlSpots, PAD_ARMS, armWords } from '../src/render/flick_pad.js';
import { padVisible } from '../src/render/controls.js';

const W = 430, H = 932, PAUSE = { x: W - 32, y: 78 };
function rig(side = 'stickRight') {
  const places = placesNow(W, H, side, PAUSE), log = [];
  const hooks = {
    stick: (v, k) => log.push(['stick', v.m > 0 ? 'on' : 'off', !!k]), flick: (a) => log.push(['flick', a]), camera: () => log.push(['camera']), pause: () => log.push(['pause']),
    viewDown: () => log.push(['viewDown']), viewTurn: (dx) => log.push(['viewTurn', dx]), viewEnd: (dx, ms) => log.push(['viewEnd', dx, ms]),
  };
  return { places, log, r: createTouchRouter({ places: () => places, hooks }) };
}

test('every on-screen control is registered in PLACES with a radius, and has a spot', () => {
  const { places } = rig();
  for (const id of ['pad', 'stick', 'camera', 'pause']) { assert.ok(PLACES.ids.includes(id), id); assert.ok(PLACES.radiusPx[id] > 0, `${id} radius`); assert.ok(places[id], `${id} placed`); }
  assert.ok(places.camera.y < places.pad.y, 'the camera button sits above the pad');
});

test('pad flick: a touch that starts on the pad is a flick, even if it ends far from the pad; the camera never sees it', () => {
  const { r, log, places } = rig(), p = places.pad;
  assert.equal(r.down(1, p.x, p.y, 0), 'pad');
  r.move(1, p.x, p.y - 20, 60); r.move(1, p.x, p.y - 80, 120); r.up(1, p.x, p.y - 140, 160);
  assert.deepEqual(log, [['flick', 'up']]);
});

test('stick drag: a touch that starts on the stick steers, and wandering over the pad or camera button does nothing else', () => {
  const { r, log, places } = rig(), s = places.stick;
  assert.equal(r.down(1, s.x, s.y, 0), 'stick');
  r.move(1, s.x + 40, s.y, 50); r.move(1, places.pad.x, places.pad.y, 100); r.move(1, places.camera.x, places.camera.y, 150); r.up(1, places.camera.x, places.camera.y, 200);
  assert.ok(log.every((e) => e[0] === 'stick'), JSON.stringify(log));
  assert.equal(log.at(-1)[1], 'off', 'let go: the stick returns to zero');
  assert.ok(!r.stickHeld);
});

test('camera button: fires once at touch-down, and dragging off it turns nothing', () => {
  const { r, log, places } = rig(), c = places.camera;
  assert.equal(r.down(1, c.x, c.y, 0), 'camera'); r.move(1, c.x + 200, c.y + 50, 40); r.up(1, c.x + 200, c.y + 50, 80);
  assert.deepEqual(log, [['camera']]);
});

test('pause: fires once at touch-down and is not a camera drag', () => {
  const { r, log } = rig();
  assert.equal(r.down(1, PAUSE.x, PAUSE.y, 0), 'pause'); r.move(1, PAUSE.x - 100, PAUSE.y + 100, 30); r.up(1, PAUSE.x - 100, PAUSE.y + 100, 60);
  assert.deepEqual(log, [['pause']]);
});

test('off-control swipe: a touch that starts on no control goes only to the camera, even if it sweeps across the pad or stick', () => {
  const { r, log, places } = rig(), y = 300;
  assert.equal(ownerAt({ x: 200, y }, places), 'view');
  r.down(1, 200, y, 0); r.move(1, 260, y, 40); r.move(1, places.pad.x, places.pad.y, 80); r.up(1, places.stick.x, places.stick.y, 120);
  assert.deepEqual(log.map((e) => e[0]), ['viewDown', 'viewTurn', 'viewTurn', 'viewEnd']);
  assert.ok(!log.some((e) => ['flick', 'stick', 'camera', 'pause'].includes(e[0])), 'no control saw it');
});

test('never two owners: two fingers each keep their own owner, a second finger on a held stick is ignored, a pointer is never re-routed', () => {
  const { r, log, places } = rig(), s = places.stick, p = places.pad;
  r.down(1, s.x, s.y, 0); r.down(2, p.x, p.y, 10);
  assert.equal(r.owner(1), 'stick'); assert.equal(r.owner(2), 'pad');
  assert.equal(r.down(3, s.x + 5, s.y, 20), 'none', 'the stick is taken');
  r.move(3, 200, 300, 30); r.up(3, 200, 300, 40); assert.ok(!log.some((e) => e[0].startsWith('view')), 'an ignored touch does not fall through to the camera');
  assert.equal(r.down(1, 100, 300, 50), 'stick', 'same pointer id, same owner');
  r.move(2, p.x + 90, p.y, 60); r.up(2, p.x + 140, p.y, 100); assert.deepEqual(log.filter((e) => e[0] === 'flick'), [['flick', 'right']]);
});

test('a cancelled touch never fires a flick; the stick lets go', () => {
  const { r, log, places } = rig(), p = places.pad, s = places.stick;
  r.down(1, p.x, p.y, 0); r.move(1, p.x, p.y - 100, 50); r.cancel(1);
  r.down(2, s.x, s.y, 60); r.cancel(2);
  assert.ok(!log.some((e) => e[0] === 'flick')); assert.ok(!r.stickHeld);
});

test('the side swap mirrors the pad, stick and camera button; the same routing holds', () => {
  const a = controlSpots(W, H, 'stickRight'), b = controlSpots(W, H, 'stickLeft');
  assert.ok(a.stick.x > W / 2 && a.pad.x < W / 2 && b.stick.x < W / 2 && b.pad.x > W / 2);
  const { r, places } = rig('stickLeft'); assert.equal(r.down(1, places.pad.x, places.pad.y, 0), 'pad'); assert.equal(r.down(2, places.stick.x, places.stick.y, 0), 'stick');
});

test('the pad has arm words for what each arm would do, and shows from load', () => {
  assert.deepEqual(PAD_ARMS.map((a) => a.arm).sort(), ['down', 'left', 'right', 'up']);
  assert.deepEqual(armWords({ up: { type: 'knockout' }, right: { type: 'vault' } }), { up: 'Tackle', right: 'Climb' });
  assert.equal(padVisible(true, false), true);
});

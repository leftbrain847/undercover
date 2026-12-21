import { test } from 'node:test';
import assert from 'node:assert';
import { fileURLToPath } from 'node:url';
import { buildPage } from '../scripts/build.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));

test('build makes one self-contained page: three.js inline, nothing loaded from elsewhere', async () => {
  const html = await buildPage(root);
  assert.match(html, /^<!DOCTYPE html>/);
  assert.ok(!/<script[^>]+src=/i.test(html), 'no external script');
  assert.ok(!/<link[^>]+href=/i.test(html), 'no external stylesheet or font');
  assert.ok(!/https?:\/\/(?!www\.w3\.org)[^"'\s)]*\.(js|css|woff2?|ttf)\b/i.test(html), 'no file URL to load');
  assert.equal(html.split('<script>').length, 2, 'exactly one inline script');
  assert.ok(html.length > 200_000, 'three.js is bundled in');
  assert.ok(!html.includes('<!-- BUNDLE -->'));
});

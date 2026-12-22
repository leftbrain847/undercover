// The homepage tile's stand-in (demo/tile.html, made by demo/make_tile.mjs): one self-contained page, and the clip starts after its still.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const page = readFileSync(new URL('../demo/tile.html', import.meta.url), 'utf8');
const clip = JSON.parse(readFileSync(new URL('../demo/clip.json', import.meta.url), 'utf8'));

test('the tile page carries everything it shows', () => {
  assert.ok(!/https?:\/\//.test(page), 'no outside address');
  assert.ok((page.match(/data:image\/webp;base64,/g) ?? []).length > 40, 'a still and the clip frames');
  assert.ok(page.includes('<meta name="sprint-public" content="yes">'), 'opts in: its picture goes public');
  assert.ok(page.length < 3e6, 'light enough to photograph at once');
});

test('the still outlasts the picture, and filming starts before the clip is under way', () => {
  const PICTURE_AT = 2500, RECORDER_SETTLE = 800; // index_engine build_showcase.py: SHOT.settle_ms, record_clips
  const stillMs = Number(/\}, (\d+)\);\n<\/script>/.exec(page)[1]), start = RECORDER_SETTLE + clip.steps[0].wait;
  assert.ok(stillMs > PICTURE_AT + 1000, `still ${stillMs} ms`);
  assert.ok(Math.abs(start - stillMs) <= 300, `filming starts at ${start} ms, the clip at ${stillMs} ms`);
});

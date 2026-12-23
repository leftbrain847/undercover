import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import TOWN from '../data/town.json' with { type: 'json' };
import { MEASURE, serve } from '../scripts/measure.mjs';

test('measure: the local host compresses text, counts bytes sent and stays inside its folder', async () => {
  const root = mkdtempSync(join(tmpdir(), 'measure-')); writeFileSync(join(root, 'index.html'), 'x'.repeat(5000));
  const s = await serve(root);
  try {
    const r = await fetch(s.url + '/'); assert.equal((await r.text()).length, 5000); assert.equal(r.headers.get('content-encoding'), 'gzip');
    assert.ok(s.sent()[0].bytes < 200, 'counted as sent, not as stored');
    assert.equal((await fetch(s.url + '/%2e%2e%2fetc/passwd')).status, 404);
  } finally { s.close(); }
});

test('measure: every sim room is a scene', () => {
  const seen = new Set(Object.values(MEASURE.scenes));
  for (const k of Object.keys(TOWN.rooms).filter((k) => k !== '$comment' && k !== 'holding_cell')) assert.ok(seen.has(k), k); // the cell is drawn in the jail
});

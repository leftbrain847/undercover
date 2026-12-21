import { test } from 'node:test';
import assert from 'node:assert';
import { checkVendor } from '../vendor/3d_engine/check_vendor.mjs';

test('3D_engine copy untouched (re-vendor from the engine, never edit vendor/)', () => {
  assert.deepEqual(checkVendor(new URL('../vendor/3d_engine/', import.meta.url)).problems, []);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';

test('Hosted route generation matches the authoritative local handlers and generator', () => {
  const result = spawnSync(process.execPath, ['scripts/build-hosted-runtime.mjs', '--check'], {
    cwd: new URL('../', import.meta.url),
    encoding: 'utf8'
  });
  assert.equal(result.status, 0, result.stderr || result.error?.message);
});

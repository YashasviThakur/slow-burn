import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,writeFileSync,chmodSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,delimiter} from 'node:path';
import {binary} from '../src/binaries.js';

test('an absolute override wins and a relative one is refused', () => {
  const dir=mkdtempSync(join(tmpdir(),'sb-bin-'));
  const tool=join(dir,'tirion'); writeFileSync(tool,''); chmodSync(tool,0o755);
  assert.equal(binary('tirion',{SLOW_BURN_TIRION:tool}),tool);
  assert.throws(()=>binary('tirion',{SLOW_BURN_TIRION:'tirion'}),/absolute path/);
});

test('PATH is searched, but only its absolute entries', () => {
  const dir=mkdtempSync(join(tmpdir(),'sb-path-'));
  const tool=join(dir,'tirion'); writeFileSync(tool,''); chmodSync(tool,0o755);
  assert.equal(binary('tirion',{PATH:['.','relative',dir].join(delimiter)},'linux',[]),tool);
  assert.throws(()=>binary('tirion',{PATH:'.'},'linux',[]),/SLOW_BURN_TIRION/);
});

test('unknown names are refused', () => assert.throws(()=>binary('curl',{}),/Unknown/));

test('no machine-specific Tirion fallback remains', () => {
  assert.throws(()=>binary('tirion',{PATH:''},'win32',[]),/SLOW_BURN_TIRION/);
});

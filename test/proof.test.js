import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';

// Runs the whole accelerated pipeline offline, exactly as `npm run proof` does,
// so a change to any stage (or to the files it reads) cannot break it silently.
test('a fresh mini proof run reaches human review', {timeout:180000}, async t => {
  const id = 'mini-test-' + Date.now();
  const p = spawn(process.execPath, ['--expose-gc','proof/run.js',id], {stdio:['ignore','pipe','inherit']});
  t.after(()=>{ if (p.exitCode===null && !p.killed) p.kill(); });
  let output = '';
  p.stdout.on('data', data=>{ output += data; });
  const [code] = await once(p,'exit');
  const read = name => JSON.parse(readFileSync('runs/'+id+'/'+name+'.json','utf8'));
  const arms = () => ['control','before','after'].map(arm=>{
    try { const r = read(arm); return arm+' '+JSON.stringify({decision:r.decision,breaks:r.breaks}); } catch { return arm+' missing'; }
  }).join('\n');
  assert.equal(code, 0, output.slice(-2000)+'\n'+arms());
  assert.equal(read('control').decision.flat, true, arms());
  assert.equal(read('before').decision.leak, true);
  assert.equal(read('after').decision.flat, true, arms());
  const fixer = read('fixer');
  assert.equal(fixer.oldPass, false);
  assert.equal(fixer.newPass, true);
  assert.equal(read('approval').status, 'human review');
  assert.equal(read('approval').merge, false);
});

import {spawnSync} from 'node:child_process';
import {test} from 'node:test';
import assert from 'node:assert/strict';

test('npm run judge kills a run, resumes it and reports the saved leak test',{timeout:300000},()=>{
  const result=spawnSync(process.execPath,['proof/judge.js'],{encoding:'utf8',timeout:290000});
  assert.equal(result.status,0,result.stdout.slice(-2000)+result.stderr.slice(-2000));
  assert.match(result.stdout,/3\/3 PASS/);
  assert.match(result.stdout,/failed on the original code \(.*(dispatched after close|retained)/);
});

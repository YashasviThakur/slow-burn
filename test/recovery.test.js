import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';

test('kill during control, resume without repeating baseline', {timeout:60000}, async t => {
  const id = 'drill-' + Date.now();
  const read = name => readFileSync('runs/'+id+'/'+name,'utf8');
  function start() {
    const p = spawn(process.execPath,['src/cli.js',id],{stdio:['ignore','pipe','inherit']});
    t.after(()=>{ if (p.exitCode===null && !p.killed) p.kill(); });
    return p;
  }
  const first = start();
  let output = '';
  first.stdout.on('data', data=>{
    output += data;
    if (output.includes('larger started')) first.kill('SIGKILL');
  });
  await once(first,'exit');
  assert.ok(first.killed,output);
  const saved = read('baseline.json');
  const next = start();
  next.stdout.pipe(process.stdout);
  const [code] = await once(next,'exit');
  assert.equal(code,0);
  assert.equal(saved,read('baseline.json'));
  const events = read('trace.jsonl').trim().split('\n').map(line=>JSON.parse(line));
  assert.equal(events.filter(e=>e.stage==='baseline' && e.detail==='started').length,1);
  assert.ok(events.some(e=>e.detail==='resume'));
  assert.equal(JSON.parse(read('summary.json')).confirmed,true);
  console.log('Crash evidence: runs/'+id);
});

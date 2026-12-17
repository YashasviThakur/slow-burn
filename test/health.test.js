import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {health} from '../proof/health.js';

function run(files){
  const dir=mkdtempSync(join(tmpdir(),'sb-health-'));
  for(const [name,value] of Object.entries(files))
    writeFileSync(join(dir,name),typeof value==='string'?value:JSON.stringify(value));
  return dir;
}
const now=Date.parse('2026-12-19T22:00:00Z');
const beat=(s)=>({phase:'before',completed:40,count:264,at:new Date(now-s*1000).toISOString()});
const base={'meta.json':{profile:'night'},'owner.json':{pid:42},'segments.json':[{phase:'control',status:'complete'},{phase:'before',status:'open'}],
  'trace.jsonl':JSON.stringify({stage:'before',detail:'new segment 1'})+'\n'};

test('a fresh heartbeat on a live owner is healthy',()=>{
  const r=health(run({...base,'heartbeat.json':beat(20)}),now,()=>true);
  assert.equal(r.ok,true);
  assert.deepEqual(r.cycle,[40,264]);
});
test('a heartbeat older than two cycles needs attention',()=>{
  const r=health(run({...base,'heartbeat.json':beat(75)}),now,()=>true);
  assert.equal(r.ok,false);
  assert.match(r.notes.join(' '),/more than two cycles/);
});
test('a dead owner says to resume with the same command',()=>{
  const r=health(run({...base,'heartbeat.json':beat(5)}),now,()=>false);
  assert.equal(r.state,'stopped');
  assert.match(r.notes.join(' '),/resume with the same command/);
});
test('a finished run reports its status',()=>{
  const r=health(run({...base,'approval.json':{status:'human review'}}),now,()=>false);
  assert.equal(r.state,'finished');
  assert.equal(r.ok,true);
});

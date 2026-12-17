import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {store,hash} from './store.js';
const id='fixer-drill-'+Date.now();
const db=store(id);
const start=()=>spawn(process.execPath,['--expose-gc','proof/run.js',id,'--live'],
  {stdio:['ignore','pipe','inherit']});
const first=start();
first.stdout.on('data',data=>{
  process.stdout.write(data);
  if(String(data).includes('fixer candidate staged'))first.kill('SIGKILL');
});
await once(first,'exit');
assert.ok(first.killed,'Fixer did not reach the interruption point');
const saved=['before.json','control.json','try1.turn.json','candidate.js'];
const fingerprint=()=>saved.map(name=>hash(readFileSync(db.file(name))));
const initial=fingerprint();
const resumed=start();
resumed.stdout.pipe(process.stdout);
const [code]=await once(resumed,'exit');
assert.equal(code,0);
assert.deepEqual(fingerprint(),initial);
const events=readFileSync(db.file('trace.jsonl'),'utf8').trim().split('\n').map(JSON.parse);
assert.equal(events.filter(e=>e.stage==='try1'&&e.detail==='Tirion launch reserved').length,1);
assert.equal(events.filter(e=>e.stage==='handoff'&&e.detail==='complete').length,1);
assert.ok(events.some(e=>e.detail==='resume'));
console.log('Recovered without a second model call or approval:',id);

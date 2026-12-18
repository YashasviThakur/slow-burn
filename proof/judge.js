// One command for a judge: start an offline proof run, kill it in the middle of the leak
// measurement, start it again and check that finished work was not repeated.
// No accounts, tokens or model calls. Usage: npm run judge
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {store,hash,root} from './store.js';

const id='judge-'+Date.now();
const db=store(id);
let child;
process.on('exit',()=>child?.kill());
const start=()=>child=spawn(process.execPath,['--expose-gc','proof/run.js',id],{cwd:root,stdio:['ignore','pipe','inherit']});

console.log('1/3 Starting an offline proof run: '+id);
const first=start();
let output='',timer;
first.stdout.on('data',data=>{
  process.stdout.write(data);
  output+=data;
  if(!timer&&output.includes('before new segment'))timer=setTimeout(()=>first.kill('SIGKILL'),2500);
});
await once(first,'exit');
assert.ok(first.killed&&!db.has('handoff.json'),'The run ended before the plug was pulled');
const control=hash(readFileSync(db.file('control.json')));

console.log('\n2/3 Plug pulled (SIGKILL) during the leak measurement. Starting the same run again.');
const second=start();
second.stdout.pipe(process.stdout);
const [code]=await once(second,'exit');

assert.equal(code,0,'The resumed run did not reach human review');
assert.equal(hash(readFileSync(db.file('control.json'))),control,'The finished control arm changed');
const events=readFileSync(db.file('trace.jsonl'),'utf8').trim().split('\n').map(line=>JSON.parse(line));
assert.equal(events.filter(e=>e.stage==='control'&&e.detail==='complete').length,1);
const segments=db.read('segments.json').filter(s=>s.phase==='before').map(s=>s.status);
assert.deepEqual(segments,['interrupted','complete']);
assert.equal(db.read('approval.json').status,'human review');

console.log('\n3/3 PASS');
console.log('  Control arm: measured once, not repeated after the restart.');
console.log('  Leak arm: the cut-off segment is kept and marked interrupted, then measured again from a fresh pool.');
console.log('  Leak test: failed on the original code ('+db.read('leak-before.json').saw.join(', ')+'), passes with the guard.');
console.log('  Report: '+db.file('morning.html'));

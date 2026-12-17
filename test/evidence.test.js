import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {watch} from '../proof/watch.js';
import {patch} from '../proof/fix.js';
const file=name=>readFileSync('evidence/'+name,'utf8');
const get=name=>JSON.parse(file(name+'.json'));
const lines=name=>file(name).trim().split('\n').map(JSON.parse);
test('recompute the recorded decisions and candidate hash from evidence',()=>{
  const times=[];
  for(const arm of ['control','before','after']){
    const artifact=get(arm);
    const rows=lines(artifact.file);
    assert.equal(rows.length,11);
    assert.ok(rows.every((r,i)=>r.i===i&&r.generator.pid!==r.resources.pid));
    assert.deepEqual(watch(rows,'mini'),artifact.decision);
    assert.ok(artifact.decision[arm==='before'?'leak':'flat']);
    times.push(Date.parse(rows[0].at),Date.parse(rows.at(-1).at));
  }
  assert.deepEqual([...times].sort((a,b)=>a-b),times);
  assert.equal(patch(get('fixer').source).change.candidate,get('approval').candidate);
  assert.equal(get('approval').merge,false);
  assert.ok(file('morning.html').includes(get('pull').url));
});
test('drill has one Fixer turn, two Fixer entries, one completed handoff',()=>{
  const events=lines('crash-drill.jsonl');
  const count=(stage,detail)=>events.filter(e=>e.stage===stage&&e.detail===detail).length;
  assert.equal(count('fixer','start'),2);
  assert.equal(count('try1','Tirion launch reserved'),1);
  assert.equal(count('handoff','complete'),1);
});

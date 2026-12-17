import test from 'node:test';
import assert from 'node:assert/strict';
import {watch} from '../proof/watch.js';
import {schedule} from '../proof/measure.js';

test('growth needs queue pressure, failed probes and healthy upstream',()=>{
  const rows=Array.from({length:9},(_,i)=>({busy:Math.min(i+1,6),direct:'ok',
    errors:i>=6?1:0,peak:i>=6?i:0,queued:0}));
  assert.ok(watch(rows,'mini').leak);
  assert.equal(watch(rows.slice(1),'mini').leak,false);
  assert.equal(watch(rows.map(r=>({...r,peak:0})),'mini').leak,false);
  assert.equal(watch(rows.map(r=>({...r,direct:'timeout'})),'mini').leak,false);
  const gc=rows.map((r,i)=>({...r,busy:0,errors:0,peak:0,heap:i%2?300:80}));
  assert.equal(watch(gc,'mini').flat,true);
  assert.equal(watch(gc,'mini').leak,false);
  assert.deepEqual(rows.map((_,i)=>schedule(i)),rows.map((_,i)=>schedule(i)));
});

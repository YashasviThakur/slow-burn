import {test} from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import {setTimeout as sleep} from 'node:timers/promises';
import {runScenario,withDelay,SCENARIOS} from '../proof/lifecycle.js';
import {guarded,parseGuard} from '../proof/grammar.js';
import {forward} from '../fixtures/forward.js';

test('a request that reaches the app late still exposes leaking code',async t=>{
  // A busy machine: every request reaches its server 200 ms after the client sent it.
  const emit=http.Server.prototype.emit;
  t.mock.method(http.Server.prototype,'emit',function(name,...args){
    if(name!=='request')return emit.call(this,name,...args);
    sleep(200).then(()=>emit.call(this,name,...args));
    return true;
  });
  const fixed=guarded(parseGuard('if (res.destroyed || res.writableEnded) return;'));
  for(const s of SCENARIOS.filter(x=>x.expect.dispatched===false)){
    const leaking=await runScenario(withDelay(forward),s);
    assert.ok(leaking.failures.includes('dispatched after close'),s.id+' passed on leaking code');
    assert.deepEqual((await runScenario(withDelay(fixed),s)).failures,[],s.id);
  }
});

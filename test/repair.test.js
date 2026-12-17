import {test} from 'node:test';
import assert from 'node:assert/strict';
import {compileGuard,diagnose} from '../src/repair.js';

test('a candidate can only suppress dispatch for valid lifecycle states',()=>{
  const guard=compileGuard('if (res.destroyed || res.writableEnded) return;');
  const proxy={web:()=>42};
  assert.equal(guard(proxy,{complete:true},{destroyed:false}),42);
  assert.equal(guard(proxy,{},{destroyed:true}),undefined);
  for (const value of ['if (req.complete) return;','if (req.destroyed) return;',
    'if (res.destroyed) return; process.exit();','if (foo.bar) return;']){
    assert.throws(()=>compileGuard(value));
  }
});
test('no AI call on incomplete evidence',async()=>{
  await assert.rejects(diagnose({direct:'timeout'},{}),/Insufficient/);
});

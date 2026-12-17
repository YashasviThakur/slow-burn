import {test} from 'node:test';
import assert from 'node:assert/strict';
import {scan,scout} from '../proof/scout.js';
import {environment} from '../proof/store.js';

test('pin target distribution and register the exact three risk sites',()=>{
  assert.equal(environment().httpxy.length,40);
  for(const row of scout().rows)assert.deepEqual(row.lines,row.expected,row.path);
});
test('ignore a listener registered before middleware and guarded dispatch',()=>{
  assert.equal(scan("function run(req,res){res.once('close',next);handler(req,res,next)}").length,0);
  assert.equal(scan('function f(){if (res.destroyed) return; return proxy.web(req,res,options);}').length,0);
});

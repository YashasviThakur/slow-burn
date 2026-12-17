import test from 'node:test';
import assert from 'node:assert/strict';
import { forward } from '../src/guard.js';

test('does not dispatch when the response is destroyed', () => {
  let calls = 0;
  const proxy = { web() { calls++; } };
  const req = { complete: true };
  const res = { destroyed: true };
  const options = {};

  forward(proxy, req, res, options);

  assert.equal(calls, 0);
});

test('dispatches a complete request once and returns the proxy result', () => {
  const req = { complete: true };
  const res = { destroyed: false };
  const options = {};
  const result = {};
  const calls = [];
  const proxy = {
    web(...args) {
      calls.push(args);
      return result;
    },
  };

  assert.strictEqual(forward(proxy, req, res, options), result);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].length, 3);
  assert.strictEqual(calls[0][0], req);
  assert.strictEqual(calls[0][1], res);
  assert.strictEqual(calls[0][2], options);
});

test('an ended response is never dispatched even before destruction',()=>{
  const proxy={web(){assert.fail('unexpected dispatch');}};
  forward(proxy,{complete:true},{destroyed:false,writableEnded:true},{});
});

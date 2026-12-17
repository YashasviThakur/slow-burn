import test from 'node:test';
import assert from 'node:assert/strict';
import {checkProposal,checkCase,RECORDED_PROPOSAL} from '../proof/fix.js';

const guard='if (res.destroyed || res.writableEnded) return;';
const leakCase={req:{complete:true,destroyed:true},res:{destroyed:true,writableEnded:false},forward:false};

test('a guard with a case that catches the leak is accepted', () => {
  const {change}=checkProposal(RECORDED_PROPOSAL);
  assert.equal(change.source,guard);
  assert.deepEqual(change.case,leakCase);
});

test('a case that the unguarded line already passes is refused', () => {
  const easy={req:{complete:false,destroyed:false},res:{destroyed:false,writableEnded:false},forward:true};
  assert.throws(()=>checkProposal(JSON.stringify({guard,case:easy})),/does not catch/);
});

test('code, extra fields and wrong types are refused', () => {
  assert.throws(()=>checkProposal(guard),/JSON/);
  assert.throws(()=>checkProposal(JSON.stringify({guard,case:leakCase,run:'x'})),/guard,case/);
  assert.throws(()=>checkCase({...leakCase,req:{complete:'yes',destroyed:true}}),/exactly/);
  assert.throws(()=>checkCase({...leakCase,res:{destroyed:true,writableEnded:false,headersSent:true}}),/exactly/);
  assert.throws(()=>checkProposal(JSON.stringify({guard:'process.exit(1)',case:leakCase})),/guard line|Unsupported|grammar|guard/i);
});

import {compileGuard,predicate} from '../src/repair.js';

test('the guard grammar admits only the four lifecycle fields, exactly spelled', () => {
  for(const ok of ['if (res.destroyed) return;',
    'if (res.destroyed || res.writableEnded) return;'])
    assert.equal(typeof compileGuard(ok),'function',ok);
  const escapes=[
    'if (res.destroyed || process.exit(1)) return;',
    'if (res.destroyed && res.writableEnded) return;',
    'if (!res.destroyed) return;',
    'if (res.destroyed===true) return;',
    'if (res["destroyed"]) return;',
    'if (res.destroyed) return; process.exit(1);',
    'if (res.destroyed) { return; }',
    'if (res.destroyed || res.destroyed || res.destroyed) return;',
    'if (res.constructor) return;',
    'if (globalThis.process) return;',
    'if (res.destroyed) return',            // missing semicolon
    'if(res.destroyed) return;',            // spacing must match the template
    'if (res.destroyed) return; ',          // trailing space
    'if (req.complete) return;',            // grammar-valid but fails lifecycle test
    'if (res.writableEnded) return;',       // misses a destroyed response
    'if (req.destroyed || res.destroyed) return;', // would skip a completed request
    'if (res.writableEnded || req.complete) return;',
    '',
    'return;',
  ];
  for(const bad of escapes)assert.throws(()=>compileGuard(bad),/Unsupported guard|lifecycle/,JSON.stringify(bad));
  assert.throws(()=>predicate('if (res.destroyed || res.headersSent) return;'),/Unsupported guard/);
});

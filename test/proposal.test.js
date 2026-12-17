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

import assert from 'node:assert/strict';
import test from 'node:test';
import {checkPatch,patch} from '../proof/fix.js';
test('same regression fails old integration and passes one-line fix',()=>{
  const {change,next}=patch('if (res.destroyed) return;');
  assert.equal(change.oldPass,false);
  assert.equal(change.newPass,true);
  assert.throws(()=>checkPatch({'fixtures/forward.js':next,'test/a.js':''}));
  assert.throws(()=>checkPatch({'fixtures/forward.js':next+'extra'}));
  assert.throws(()=>patch('if (req.complete) return;'));
});

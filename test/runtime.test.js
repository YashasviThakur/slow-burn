import test from 'node:test';
import assert from 'node:assert/strict';
import {nodeMajor,environment,plan} from '../proof/store.js';

test('node majors are read from the version string', () => {
  assert.equal(nodeMajor('v26.2.0'),26);
  assert.equal(nodeMajor('v24.11.1'),24);
  assert.equal(nodeMajor('nonsense'),0);
});

test('the night profile records whether Node matches the plan exactly', () => {
  const meta=environment('mini');
  assert.equal(meta.nodeMatchesPlan,process.version===plan.node);
  if(process.version!==plan.node) assert.throws(()=>environment('night'),/night run needs Node/);
  else assert.equal(environment('night').nodeMatchesPlan,true);
});

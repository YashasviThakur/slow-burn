// The Verifier's independent check. It runs in a scratch copy of the repository (crew.js),
// so nothing a candidate could rewrite is on its path. Exit code 0 is the ground truth Omega
// promotes; verification.json is the full report, which only the Verifier and the supervisor read.
import {readFileSync} from 'node:fs';
import {regression,patch,checkCase,runCase} from './fix.js';
// The frozen pre-repair integration. example/forward.js receives approved repairs,
// so it can never serve as the 'before' side of the regression.
import {forward} from '../fixtures/forward.js';
import {parseGuard} from './grammar.js';
import {verifyLifecycle,withDelay} from './lifecycle.js';
import {store} from './store.js';
const db=store(process.argv[2]);
const staged=db.read(db.has('staged.json')?'staged.json':'fixer.json');
const {source,case:proposed}=staged;
const {next}=patch(source,staged.line??3);
const candidate=readFileSync(db.file('candidate.js'),'utf8');
const report={schema:3,source,line:staged.line??3,checks:[]};
const fail=reason=>{
  report.passed=false;report.reason=reason;
  db.save('verification.json',report);
  console.error(reason);
  process.exit(1);
};
if(next!==candidate)fail('Candidate differs from the checked guard');
// Only import the reconstructed, grammar-checked source, never a mutable worker
// file and never raw model output.
const repaired=await import('data:text/javascript;base64,'+Buffer.from(next).toString('base64'));
const oldPass=regression(forward),newPass=regression(repaired.forward);
report.checks.push({id:'frozen-regression',oldPass,newPass});
// Tirion's own case is required: a missing or null case fails verification
// rather than silently passing. Runs recorded before cases existed must be
// re-run, not waved through.
if(!proposed)fail('Missing regression case in fixer.json: verification cannot pass without one');
const testCase=checkCase(proposed);
const caseOld=runCase(forward,testCase),caseNew=runCase(repaired.forward,testCase);
report.checks.push({id:'fixer-case',caseOld,caseNew});
console.log({oldPass,newPass,caseOld,caseNew});
if(oldPass||!newPass)fail('Regression failed to discriminate');
if(caseOld||!caseNew)fail('Proposed case failed to discriminate');
// Independent lifecycle scenarios on loopback with real httpxy, including held-out ones the
// Fixer never saw. The handler waits 40 ms before dispatch, like async middleware.
const lifecycle=await verifyLifecycle(withDelay(repaired.forward),parseGuard(source));
report.lifecycle={passed:lifecycle.passed,total:lifecycle.total,visibleFailed:lifecycle.visibleFailed,
  heldoutFailed:lifecycle.heldoutFailed,results:lifecycle.results.map(r=>({id:r.id,visible:r.visible,passed:r.passed,failures:r.failures}))};
console.log({lifecycle:lifecycle.passed,visibleFailed:lifecycle.visibleFailed,heldoutFailed:lifecycle.heldoutFailed});
if(!lifecycle.passed)fail('Lifecycle scenarios failed: '+lifecycle.visibleFailed+' visible, '+lifecycle.heldoutFailed+' held out');
report.passed=true;
db.save('verification.json',report);

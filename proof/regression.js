import {readFileSync} from 'node:fs';
import {regression,patch,checkCase,runCase} from './fix.js';
// The frozen pre-repair integration. example/forward.js receives approved repairs,
// so it can never serve as the 'before' side of the regression.
import {forward} from '../fixtures/forward.js';
import {store} from './store.js';
const db=store(process.argv[2]);
const {source,case:proposed}=db.read('fixer.json');
const {next}=patch(source);
const candidate=readFileSync(db.file('candidate.js'),'utf8');
if(next!==candidate)throw Error('Candidate differs from approved template');
// Only import the reconstructed, grammar-checked source, never a mutable worker
// file and never raw model output.
const repaired=await import('data:text/javascript;base64,'+Buffer.from(next).toString('base64'));
const oldPass=regression(forward),newPass=regression(repaired.forward);
// Tirion's own case is required: a missing or null case fails verification
// rather than silently passing. Runs recorded before cases existed must be
// re-run, not waved through.
if(!proposed)throw Error('Missing regression case in fixer.json: verification cannot pass without one');
const testCase=checkCase(proposed);
const caseOld=runCase(forward,testCase),caseNew=runCase(repaired.forward,testCase);
console.log({oldPass,newPass,caseOld,caseNew});
if(oldPass||!newPass)throw Error('Regression failed to discriminate');
if(caseOld||!caseNew)throw Error('Proposed case failed to discriminate');

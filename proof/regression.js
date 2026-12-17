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
// Only import the reconstructed, grammar-checked source, never a mutable worker file.
const repaired=await import('data:text/javascript;base64,'+Buffer.from(next).toString('base64'));
const oldPass=regression(forward),newPass=regression(repaired.forward);
// Tirion's own case, when the run has one (runs recorded before it was added do not).
const testCase=proposed&&checkCase(proposed);
const caseOld=testCase?runCase(forward,testCase):null,caseNew=testCase?runCase(repaired.forward,testCase):null;
console.log({oldPass,newPass,caseOld,caseNew});
if(oldPass||!newPass)throw Error('Regression failed to discriminate');
if(testCase&&(caseOld||!caseNew))throw Error('Proposed case failed to discriminate');

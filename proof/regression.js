import {readFileSync} from 'node:fs';
import {regression,patch} from './fix.js';
// The frozen pre-repair integration. example/forward.js receives approved repairs,
// so it can never serve as the 'before' side of the regression.
import {forward} from '../fixtures/forward.js';
import {store} from './store.js';
const db=store(process.argv[2]);
const {source}=db.read('fixer.json');
const {next}=patch(source);
const candidate=readFileSync(db.file('candidate.js'),'utf8');
if(next!==candidate)throw Error('Candidate differs from approved template');
// Only import the reconstructed, grammar-checked source, never a mutable worker file.
const repaired=await import('data:text/javascript;base64,'+Buffer.from(next).toString('base64'));
const oldPass=regression(forward),newPass=regression(repaired.forward);
console.log({oldPass,newPass});
if(oldPass||!newPass)throw Error('Regression failed to discriminate');

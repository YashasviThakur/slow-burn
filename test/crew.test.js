import test from 'node:test';
import assert from 'node:assert/strict';
import {writeFileSync,rmSync} from 'node:fs';
import {store} from '../proof/store.js';
import {patch} from '../proof/fix.js';
import {openCrew,detective,fixer,verifier,ledger} from '../proof/crew.js';

function run(name){
  const id='crewtest-'+name+'-'+process.pid;
  rmSync('runs/'+id,{recursive:true,force:true});
  return {id,db:store(id)};
}

test('the verifier promotes a guard that passes the frozen regression in a scratch copy', async () => {
  const {id,db}=run('good');
  const {change,next}=patch('if (res.destroyed || res.writableEnded) return;');
  const crew=await openCrew(db);
  try{
    const proposed=await fixer(crew,db,async()=>({mode:'recorded policy',...change,
      case:{req:{complete:true,destroyed:true},res:{destroyed:true,writableEnded:false},forward:false}}));
    db.save('fixer.json',proposed);
    writeFileSync(db.file('candidate.js'),next);
    const receipt=await verifier(crew,db,id);
    assert.deepEqual(receipt.promotions,['promote']);
    assert.equal(db.read('fixer.omega.json').status,'stopped');
    ledger(crew,db);
    assert.equal(db.read('crew.json').roster.length,3); // Detective, Fixer, Verifier; Scout is a deterministic step, not a member
  }finally{await crew.close();rmSync('runs/'+id,{recursive:true,force:true});}
});

test('the verifier rejects a candidate file that differs from the checked guard', async () => {
  const {id,db}=run('bad');
  const {change}=patch('if (res.destroyed || res.writableEnded) return;');
  const crew=await openCrew(db);
  try{
    db.save('fixer.json',{mode:'recorded policy',...change});
    writeFileSync(db.file('candidate.js'),'export const forward=()=>42;\n');
    await assert.rejects(verifier(crew,db,id),/Verifier rejected/);
    assert.deepEqual(db.read('verifier.omega.json').promotions,['reject']);
  }finally{await crew.close();rmSync('runs/'+id,{recursive:true,force:true});}
});

test('a member that spends past its budget is killed', async () => {
  const {id,db}=run('budget');
  const crew=await openCrew(db);
  try{
    db.save('detective.usage.json',{micros:90000});
    await assert.rejects(detective(crew,db,async()=>({hypothesis:'dispatch',confidence:'high',origin:'test'})),/budget/);
    assert.equal(db.read('detective.omega.json').status,'killed');
  }finally{await crew.close();rmSync('runs/'+id,{recursive:true,force:true});}
});

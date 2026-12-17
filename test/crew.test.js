import test from 'node:test';
import assert from 'node:assert/strict';
import {writeFileSync,rmSync} from 'node:fs';
import {store} from '../proof/store.js';
import {patch} from '../proof/fix.js';
import {openCrew,detective,fixer,verifier,ledger,scoped} from '../proof/crew.js';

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
    const {passed,receipt,report}=await verifier(crew,db,id);
    assert.equal(passed,true);
    assert.deepEqual(receipt.promotions,['promote']);
    // The independent lifecycle scenarios ran and all passed, held-out ones included.
    assert.equal(report.lifecycle.passed,true);
    assert.ok(report.lifecycle.results.some(r=>!r.visible));
    assert.equal(db.read('fixer.omega.json').status,'stopped');
    ledger(crew,db);
    const record=db.read('crew.json');
    assert.equal(record.roster.length,3); // Detective, Fixer, Verifier; Scout is a deterministic step, not a member
    // Each member's work is a completed society assignment carrying its artifact hash.
    assert.deepEqual(record.handoffs.map(h=>h.to),['fixer','verifier']);
    assert.ok(record.handoffs.every(h=>h.artifacts.length===1&&/^sha256-/.test(h.artifacts[0])));
  }finally{await crew.close();rmSync('runs/'+id,{recursive:true,force:true});}
});

test('the verifier rejects a candidate file that differs from the checked guard', async () => {
  const {id,db}=run('bad');
  const {change}=patch('if (res.destroyed || res.writableEnded) return;');
  const crew=await openCrew(db);
  try{
    db.save('fixer.json',{mode:'recorded policy',...change});
    writeFileSync(db.file('candidate.js'),'export const forward=()=>42;\n');
    const {passed}=await verifier(crew,db,id);
    assert.equal(passed,false);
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

test('the verifier rejects a guard that passes the visible checks but fails a held-out scenario', async () => {
  const {id,db}=run('heldout');
  // Passes the frozen regression and its own case, but dispatches for a response that an
  // earlier middleware already ended: only the held-out captured state catches it.
  const {change,next}=patch('if (res.destroyed) return;');
  const crew=await openCrew(db);
  try{
    db.save('fixer.json',{mode:'test',...change,
      case:{req:{complete:true,destroyed:true},res:{destroyed:true,writableEnded:false},forward:false}});
    writeFileSync(db.file('candidate.js'),next);
    const {passed,report}=await verifier(crew,db,id);
    assert.equal(passed,false);
    assert.equal(report.lifecycle.visibleFailed,0);
    assert.equal(report.lifecycle.heldoutFailed,1);
  }finally{await crew.close();rmSync('runs/'+id,{recursive:true,force:true});}
});

test('members can only read and write their own files', () => {
  const {id,db}=run('scope');
  try{
    db.save('verify-1.json',{lifecycle:{results:[{id:'heldout-x'}]}});
    db.save('packet.json',{});
    const fixerView=scoped(db,'fixer');
    assert.throws(()=>fixerView.read('verify-1.json'),/Access denied: fixer cannot read verify-1.json/);
    assert.throws(()=>fixerView.save('detective.json',{}),/Access denied/);
    assert.deepEqual(fixerView.read('packet.json'),{});
    fixerView.save('try1.reserved.json',{});
    db.save('try1.turn.json',{});
    assert.throws(()=>scoped(db,'detective').read('try1.turn.json'),/Access denied/);
    assert.deepEqual(scoped(db,'detective').read('try1.reserved.json'),{}); // run-wide budget record
    assert.throws(()=>scoped(db,'verifier').save('candidate.js','x'),/Access denied/);
  }finally{rmSync('runs/'+id,{recursive:true,force:true});}
});

test('the Windows directory-fsync allowance changes nothing on other platforms',async()=>{
  const {allowWindowsDirectorySync}=await import('../proof/crew.js');
  assert.equal(await allowWindowsDirectorySync('linux'),false);
});

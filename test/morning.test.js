import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,cpSync,readFileSync,writeFileSync,existsSync,appendFileSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {render,wentWrong,attention,lightLine} from '../proof/report.js';

test('the handover states the night01 result and what went wrong',()=>{
  const db=evidenceDb();
  cpSync('evidence/night01',join(db.file('.')),{recursive:true,force:true});
  render(db,{note:'Re-rendered later.'});
  const page=text(readFileSync(db.file('morning.html'),'utf8'));
  assert.match(page,/We found where your sockets went/);
  assert.match(page,/Original code 256 \/ 256 35/);
  assert.match(page,/cut off before it counted a single sample/);
  assert.match(page,/hole in our own verifier/);
  assert.match(page,/Re-rendered later/);
});

// The committed proof03 evidence is a real live run, so it is the report's fixture.
function evidenceDb(){
  const dir=mkdtempSync(join(tmpdir(),'slow-burn-morning-'));
  cpSync('evidence',dir,{recursive:true});
  const file=name=>join(dir,name);
  return {file,has:name=>existsSync(file(name)),read:name=>JSON.parse(readFileSync(file(name),'utf8')),
    save:(name,value)=>writeFileSync(file(name),value)};
}
const text=html=>html.replace(/<[^>]+>/g,' ').replace(/\s+/g,' ');

test('the Morning Report names each crew member and what needs the reader',()=>{
  const db=evidenceDb();
  render(db);
  const page=text(readFileSync(db.file('morning.html'),'utf8'));
  for(const heading of ['The crew’s night','What went wrong tonight','Needs your attention','What this run can’t tell you'])
    assert.ok(page.includes(heading),heading);
  assert.match(page,/Scout \(deterministic ESLint step\): flagged 3 lines; 3 matched/);
  assert.match(page,/Fixer \(Tirion\): proposed one line/);
  assert.match(page,/Verifier : no Omega receipt in this run/);
  assert.match(page,/Review the draft, and wait for SonarQube/);
});

test('failures in the trace show up under what went wrong',()=>{
  const db=evidenceDb();
  appendFileSync(db.file('trace.jsonl'),[
    {stage:'omega',detail:'resume'},{stage:'try2',detail:'rejected or incomplete'},
    {stage:'before',detail:'new segment 1'},{stage:'before',detail:'new segment 2'}
  ].map(e=>JSON.stringify(e)+'\n').join(''));
  const arms=[{decision:{leak:true}},{decision:{leak:true}}];
  const data=[[{errors:0}],[{errors:2}]];
  const problems=wentWrong(db,{arms,data,cost:'unavailable',pull:{gate:{status:'failed'}}}).join(' | ');
  assert.match(problems,/stopped 1 time and picked up/);
  assert.match(problems,/try2: rejected or incomplete/);
  assert.match(problems,/before arm started a fresh target/);
  assert.match(problems,/control arm, which has no cancellations, still looked like a leak/);
  assert.match(problems,/original code, 2 normal requests timed out at the 450 ms deadline as the leak built up/);
  assert.match(problems,/cost of at least one model turn/);
  assert.match(problems,/SonarQube did not pass/);
});

test('a clean night says nothing went wrong without claiming certainty',()=>{
  const db=evidenceDb();
  writeFileSync(db.file('trace.jsonl'),'');
  const [only]=wentWrong(db,{arms:[{decision:{leak:false}}],data:[[{errors:0}]],cost:'$0.01',pull:null});
  assert.match(only,/not proof that nothing happened/);
});

test('the attention list follows the gate and the run profile',()=>{
  const meta={id:'night01',profile:'night',dirty:false,nodeMatchesPlan:false,node:'v24.0.0'};
  const ready=attention(null,{meta,good:true,pull:{url:'x',gate:{status:'passed'}}}).join(' ');
  assert.match(ready,/ready for your review/);
  assert.match(ready,/Commit evidence\/night01|Commit <code>evidence\/night01/);
  assert.match(ready,/not the planned version/);
  assert.match(attention(null,{meta:{...meta,profile:'mini'},good:false,pull:null})[0],/Hold the change/);
  assert.notEqual(lightLine(true,0),lightLine(false,0));
});

test('the report uses the final verified attempt and respects a guarded target',()=>{
  const db=evidenceDb();
  const save=(name,value)=>db.save(name+'.json',JSON.stringify(value));
  save('fixer',{...db.read('fixer.json'),attempt:2,verified:true});
  save('verifier.omega',{promotions:['reject']});
  save('verify-2',{attempt:2,passed:true,lifecycle:{passed:true,total:7,results:Array(7).fill({passed:true})}});
  save('pull',{state:'already guarded'});
  render(db);
  const page=text(readFileSync(db.file('morning.html'),'utf8'));
  assert.match(page,/Attempt 2. Omega promoted the guard. Lifecycle checks passed 7 of 7/);
  assert.match(page,/target already has a guard/);
  assert.doesNotMatch(page,/did not promote|open a draft with/);
  assert.match(page,/verify-2.json/);
});

test('an abstention is not presented as a confident diagnosis',()=>{
  const db=evidenceDb();
  db.save('detective.json',JSON.stringify({decision:'abstain',hypothesis:'unknown',confidence:'low',origin:'local fallback'}));
  render(db);
  const page=text(readFileSync(db.file('morning.html'),'utf8'));
  assert.match(page,/Abstained with low confidence/);
  assert.match(page,/using local fallback/);
  assert.doesNotMatch(page,/blamed with/);
});

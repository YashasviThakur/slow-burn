// End-to-end runs of the live path with a stand-in Tirion: the Detective's decision, the
// Fixer and Verifier taking turns, abstention, and what each agent is allowed to see.
import test from 'node:test';
import assert from 'node:assert/strict';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {readFileSync,rmSync,existsSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {fileURLToPath} from 'node:url';

const run=promisify(execFile);
const root=fileURLToPath(new URL('..',import.meta.url));
const fake=join(root,'test/fake-tirion.mjs');
const skip=process.platform==='win32'?'the stand-in Tirion is a script with a shebang':false;

async function live(name,mode){
  const id='livetest-'+name+'-'+process.pid;
  const log=join(tmpdir(),id+'.jsonl');
  rmSync(join(root,'runs',id),{recursive:true,force:true});
  rmSync(log,{force:true});
  const env={...process.env,SLOW_BURN_TIRION:fake,FAKE_TIRION_MODE:mode,FAKE_TIRION_LOG:log,
    SONAR_TOKEN:'test-placeholder',GH_TOKEN:'test-placeholder'};
  let code=0;
  try{await run(process.execPath,['--expose-gc','proof/run.js',id,'--live'],{cwd:root,env,timeout:240000});}
  catch(error){code=error.code;}
  const dir=join(root,'runs',id);
  const read=f=>JSON.parse(readFileSync(join(dir,f),'utf8'));
  const calls=existsSync(log)?readFileSync(log,'utf8').trim().split('\n').map(l=>JSON.parse(l)):[];
  return {id,dir,read,calls,code,has:f=>existsSync(join(dir,f)),
    cleanup:()=>{rmSync(dir,{recursive:true,force:true});rmSync(log,{force:true});}};
}

test('a rejected candidate is learned from and the second one is verified',{skip,timeout:300000},async()=>{
  const r=await live('learns','learns');
  try{
    assert.equal(r.code,0);
    assert.equal(r.read('detective.json').decision,'repair');
    assert.equal(r.read('detective.json').origin,'Tirion');
    const fixer=r.read('fixer.json');
    assert.equal(fixer.mode,'Tirion');
    assert.equal(fixer.attempt,2);
    assert.equal(fixer.source,'if (res.closed || res.writableEnded) return;');
    // Attempt 1 passed every visible check and failed one held-out scenario.
    const first=r.read('verify-1.json');
    assert.equal(first.passed,false);
    assert.equal(first.lifecycle.visibleFailed,0);
    assert.equal(first.lifecycle.heldoutFailed,1);
    assert.equal(r.read('verify-2.json').passed,true);
    assert.equal(r.read('approval.json').status,'human review');
    // What Tirion saw: no tokens, no cause hint, never a held-out scenario name.
    assert.deepEqual(r.calls.map(c=>c.role),['detective','fixer','fixer']);
    assert.ok(r.calls.every(c=>c.secrets.length===0),'Tirion received a token');
    assert.ok(r.calls.every(c=>!c.sawCauseHint),'a prompt carried the cause');
    assert.ok(r.calls.every(c=>!c.sawScenarioNames),'a prompt named a held-out scenario');
    assert.equal(r.calls[2].retry,true);
    // Three model calls, each reserved once.
    assert.deepEqual(['detective','try1','try2','try3'].filter(l=>r.has(l+'.reserved.json')),['detective','try1','try2']);
  }finally{r.cleanup();}
});

test('a Detective that disagrees with the measurements stops the run before any repair',{skip,timeout:300000},async()=>{
  const r=await live('abstains','abstains');
  try{
    assert.equal(r.code,1);
    const d=r.read('detective.json');
    assert.equal(d.decision,'abstain');
    assert.equal(d.confidence,'contested');
    assert.equal(r.read('fixer.json').mode,'not attempted');
    assert.equal(r.has('candidate.js'),false);
    assert.equal(r.read('approval.json').status,'found, not fixed');
    assert.deepEqual(r.calls.map(c=>c.role),['detective']);
  }finally{r.cleanup();}
});

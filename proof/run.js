import {observe} from './night03.js';
import {resumeJournal} from './journal.js';
import {AgentWorkflowRunner,FileWorkflowRunStore,workflowRunStoreToolJournal,OmegaRuntime,
  ProviderRegistry,ToolRegistry,defineWorkflow,inputStep,outputStep,tool,toolStep,evaluateSpendBudget} from '@future-agi/omega-core';
import {appendFileSync,readFileSync,existsSync,renameSync} from 'node:fs';
import {setTimeout as sleep} from 'node:timers/promises';
import {environment,store,hash,plan,lock,readOrQuarantine} from './store.js';
import {scout} from './scout.js';
import {measure} from './measure.js';
import {packet,investigate,propose,patch,samples} from './fix.js';
import {draft} from './draft.js';
import {exportRun} from './export.js';
import {render} from './report.js';
import {openCrew,detective,fixer,verifier,ledger,scoped} from './crew.js';
import {sonarExports} from './sonar.js';
import {openLessons,asHistory} from './memory.js';
import {leakBefore,leakAfter} from './leaktest.js';

const args=process.argv.slice(2);
const id=args[0]==='--night03'?'night03-dry-run-'+Date.now():args[0]??'mini-'+Date.now();
const live=args.includes('--live');
const profile=args.includes('--night')?'night':'mini';
const memoryFile=args.includes('--memory')?args[args.indexOf('--memory')+1]:'';
const shift=args.includes('--night03');
if(shift&&(live!==(profile==='night')||live===args.includes('--dry-run')||args.includes('--draft')))
  throw Error('Use --night03 with --dry-run or --night --live, without --draft');
const db=store(id);
const meta={...environment(profile),id,profile,live,policy:plan.profiles[profile],seed:plan.seed};
if(shift)meta.crewMode=live?'night03':'dry-run';
if(!global.gc)throw Error('Use npm run proof -- name');
if(profile==='night'&&(!live||meta.dirty))throw Error('Night requires --live and a clean checkout');
const unlock=lock(db);
process.on('exit',unlock);
const recorded=readOrQuarantine(db,'meta.json');
if(recorded && hash(JSON.stringify(recorded))!==hash(JSON.stringify(meta)))throw Error('Run inputs changed');
db.save('meta.json',meta);
if(shift)db.event('night03',live?'live':'dry-run only, never evidence');
const observed=shift?observe(db,profile):db;
const get=name=>db.read(name+'.json');
let opened=null;
const crew=async()=>opened??=await openCrew(db);
const valid=()=>get('control').decision.flat && get('before').decision.leak;
const flagged=()=>get('scout').rows[0].lines;

// What the Fixer may learn from a rejection: counts, plus the names and reasons of failed
// visible scenarios. Held-out scenario names and outcomes stay with the Verifier.
function lesson(attempt,proposal,verdict){
  const l=verdict.lifecycle;
  return {attempt,guard:proposal.source,line:proposal.line,
    rejected:l?{visibleFailed:l.visibleFailed,heldoutFailed:l.heldoutFailed,
      visible:l.results.filter(r=>r.visible&&!r.passed).map(r=>({id:r.id,failures:r.failures}))}:
      {reason:verdict.reason??'verification failed'}};
}

const stages={
  scout:()=>{
    const result=scout();
    if(!result.rows[0].lines.length)throw Error('Scout could not locate the dispatch');
    db.save('eslint.json',result.rows.map(row=>({filePath:row.path,messages:row.messages})));
    return result;
  },
  control:()=>measure(observed,'control',profile),
  before:()=>measure(observed,'before',profile),
  detective:async()=>{
    const data=packet(db,get('control'),get('before'),get('scout'));
    db.save('packet.json',data);
    if(!valid())return {schema:3,hypothesis:'inconclusive',decision:'abstain',confidence:'uncertain',origin:'measurements'};
    return detective(await crew(),db,ctx=>investigate(scoped(db,'detective'),data,live,evaluateSpendBudget,{signal:ctx.signal}));
  },
  // The Fixer and the Verifier take turns: each candidate is verified before another is asked
  // for, and the Fixer learns only what a rejection lets it learn. At most plan.maxAttempts.
  fixer:async()=>{
    if(!valid())return {mode:'inconclusive'};
    const decision=get('detective');
    if(decision.decision&&decision.decision!=='repair')
      return {mode:'not attempted',reason:'The Detective abstained ('+decision.hypothesis+', '+decision.confidence+')',attempts:[]};
    const lessons=memoryFile?openLessons(memoryFile):null;
    const recalled=lessons?.recall('httpxy')??[];
    const history=asHistory(recalled),attempts=[];
    leakBefore(db,'httpxy');
    const limit=live?plan.maxAttempts:1;
    for(let attempt=1;attempt<=limit;attempt++){
      let proposal=readOrQuarantine(db,'proposal-'+attempt+'.json');
      if(!proposal){
        try{
          proposal=await fixer(await crew(),db,ctx=>propose(scoped(db,'fixer'),attempt,
            {evidence:get('packet'),detective:decision,flagged:flagged(),history},live,evaluateSpendBudget,{signal:ctx.signal}),{attempt});
        }catch(error){
          const rejected=db.has('try'+attempt+'.rejected.json')?db.read('try'+attempt+'.rejected.json').reason:null;
          proposal={mode:'unusable',attempt,reason:rejected??String(error.message??error).slice(0,160)};
        }
        db.save('proposal-'+attempt+'.json',proposal);
      }
      attempts.push({attempt,mode:proposal.mode,source:proposal.source??null,reason:proposal.reason??null});
      if(proposal.mode==='abstained')return {mode:'abstained',reason:proposal.reason,attempt,attempts};
      if(!proposal.source){
        history.push({attempt,rejected:{reason:'output did not pass the checker: '+proposal.reason}});
        if(proposal.reason==='Model request cap reached'||proposal.reason==='Run budget exhausted')break;
        continue;
      }
      if(recalled.some(l=>l.guard===proposal.source)){
        db.event('verifier','candidate '+attempt+' was already rejected in an earlier run; not re-verified');
        continue;
      }
      const {next}=patch(proposal.source,proposal.line);
      db.save('staged.json',proposal);
      db.save('candidate-'+attempt+'.js',next);
      db.save('candidate.js',next);
      db.event('fixer','candidate staged');
      await sleep(300);
      let verdict=readOrQuarantine(db,'verify-'+attempt+'.json');
      if(!verdict){
        const checked=await verifier(await crew(),db,id,{attempt});
        verdict={schema:3,attempt,passed:checked.passed,reason:checked.report?.reason??null,
          checks:checked.report?.checks??[],lifecycle:checked.report?.lifecycle??null,
          promotions:checked.receipt.promotions,receipts:checked.receipt.receipts};
        db.save('verify-'+attempt+'.json',verdict);
      }
      attempts.at(-1).verified=verdict.passed;
      if(verdict.passed)leakAfter(db,'httpxy',proposal.source);
      if(verdict.passed)return {...proposal,attempt,verified:true,verification:'verify-'+attempt+'.json',attempts,history};
      db.event('verifier','rejected candidate '+attempt);
      history.push(lesson(attempt,proposal,verdict));
      lessons?.remember({target:'httpxy',guard:proposal.source,
        visibleFailed:verdict.lifecycle?.visibleFailed??null,heldoutFailed:verdict.lifecycle?.heldoutFailed??null});
    }
    return {mode:'found, not fixed',attempts,history};
  },
  after:async()=>{
    const candidate=get('fixer');
    if(!candidate.source||!candidate.verified)return {skipped:true};
    if(candidate.candidate!==hash(readFileSync(db.file('candidate.js'))))throw Error('Patch changed');
    return measure(observed,'after',profile,candidate.source);
  },
  handoff:()=>{
    const candidate=get('fixer');
    const accepted=valid()&&get('after').decision?.flat===true&&candidate.verified===true&&
      candidate.oldPass===false&&candidate.newPass===true;
    // The receipt binds the decision to the exact evidence it rests on.
    const files=['meta.json','packet.json','detective.json','fixer.json','staged.json','control.json','before.json',
      'after.json','candidate.js','leakcheck.mjs','leak-before.json','leak-after.json',...(candidate.verification?[candidate.verification]:[])];
    const inputs=Object.fromEntries(files.filter(f=>db.has(f)).map(f=>[f,hash(readFileSync(db.file(f)))]));
    const body={id,schema:3,status:accepted?'human review':valid()?'found, not fixed':'inconclusive',
      reason:accepted?null:candidate.reason??candidate.mode??null,
      source:candidate.source,line:candidate.line??null,revision:meta.revision,merge:false,
      candidate:candidate.candidate,inputs};
    const receipt={...body,digest:hash(JSON.stringify(body))};
    db.save('approval.json',receipt);
    const exports=sonarExports({finding:valid(),scout:get('scout'),eslint:db.read('eslint.json')});
    db.save('sonar-external.json',exports.external);
    db.save('sonar-eslint.json',exports.eslint);
    render(db);
    return receipt;
  }
};

const tools=new ToolRegistry();
let stageFailed=false;
const names=Object.keys(stages);
for(const name of names){
  tools.register(tool({name,description:'Run '+name,inputSchema:{},annotations:{idempotent:true},
    execute:async()=>{
      // A finished stage is never redone. A stage file a crash left unreadable is moved aside
      // and the stage runs again; a measurement stage then starts a new, separate segment.
      const done=readOrQuarantine(db,name+'.json');
      if(done)return done;
      db.event(name,'start');
      try{
        const result=await stages[name]();
        db.save(name+'.json',result);
        db.event(name,'complete');
        return result;
      }catch(error){
        stageFailed=true;
        db.event(name,'stopped '+error.message.slice(0,140));
        throw error;
      }
    }}));
}
const workflow=defineWorkflow({id:'resource-proof-v2',name:'Slow Burn',
  steps:[inputStep(),...names.map(n=>toolStep(n,n,{arguments:{},timeoutMs:10000000})),
    outputStep('final',{inputFrom:'nodes.handoff.content'})]}).workflow;
function runner(){
  return new AgentWorkflowRunner({
    runtime:new OmegaRuntime({tools,providers:new ProviderRegistry()}),agents:[],
    journal:workflowRunStoreToolJournal(new FileWorkflowRunStore(db.file('omega.json')),id),
    onEvent(e){
      if(e.kind==='workflow.checkpointed')db.save('checkpoint.json',e.checkpoint);
      appendFileSync(db.file('omega-trace.jsonl'),JSON.stringify({at:new Date().toISOString(),
        kind:e.kind,node:e.nodeId,step:e.checkpoint?.superstep})+'\n',{flush:true});
    }
  });
}
// The stage files are the source of truth; Omega's checkpoint and journal only save work.
// When either cannot be used, both are moved aside and the workflow starts again from the top,
// which replays every finished stage from its file without redoing it.
function quarantineWorkflow(reason){
  for(const name of ['checkpoint.json','omega.json'])
    if(existsSync(db.file(name)))renameSync(db.file(name),db.file(name+'.corrupt-'+Date.now()));
  db.event('recovery','workflow state unusable ('+reason.slice(0,100)+'), restarting from stage files');
}
if(!db.has('handoff.json')){
  const cp=readOrQuarantine(db,'checkpoint.json');
  db.event('omega',cp?'resume':'start');
  try{
    if(cp){
      try{await runner().resume(workflow,{input:cp.state.input},{checkpoint:cp});}
      catch(error){
        // A stage that failed is a real failure, reported as such. Only an error from the
        // workflow state itself (an unreadable journal or a checkpoint it rejects) restarts.
        if(stageFailed||db.has('handoff.json'))throw error;
        quarantineWorkflow(String(error.message??error));
        await runner().run(workflow,{input:{id}});
      }
    }else await runner().run(workflow,{input:{id}});
    await resumeJournal({db,failed:()=>stageFailed,
      resume:saved=>runner().resume(workflow,{input:saved.state.input},{checkpoint:saved})});
  }finally{
    if(opened){ledger(opened,db);await opened.close();}
  }
}
if(!db.has('handoff.json'))throw Error('Workflow stopped. Inspect '+db.file('trace.jsonl'));
console.log(get('handoff').status,db.file('morning.html'));
if(get('handoff').status!=='human review')process.exitCode=1;
else if(args.includes('--draft'))console.log(await draft(db));
// The night run is the submitted log, but runs/ is git-ignored. Copy it into evidence/<id>/
// whatever the outcome, so a failed night is kept as honestly as a good one.
if(profile==='night'&&!shift){
  try{console.log('Evidence copied to',exportRun(id).dest,'- review and commit it.');}
  catch(e){console.error('Evidence export did not run:',e.message,
    '- review any existing evidence folder first, then run npm run export --',id,'(add --replace only to overwrite it deliberately)');}
}

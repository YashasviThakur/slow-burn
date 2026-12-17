import {AgentWorkflowRunner,FileWorkflowRunStore,workflowRunStoreToolJournal,OmegaRuntime,
  ProviderRegistry,ToolRegistry,defineWorkflow,inputStep,outputStep,tool,toolStep,evaluateSpendBudget} from '@future-agi/omega-core';
import {appendFileSync,writeFileSync,readFileSync,unlinkSync} from 'node:fs';
import {environment,store,hash,plan} from './store.js';
import {scout} from './scout.js';
import {measure} from './measure.js';
import {packet,investigate,fix,patch,samples} from './fix.js';
import {draft} from './draft.js';
import {exportRun} from './export.js';
import {render} from './report.js';
import {openCrew,detective,fixer,verifier,ledger} from './crew.js';

const args=process.argv.slice(2);
const id=args[0]??'mini-'+Date.now();
const live=args.includes('--live');
const profile=args.includes('--night')?'night':'mini';
const db=store(id);
const meta={...environment(profile),id,profile,live,policy:plan.profiles[profile],seed:plan.seed};
if(!global.gc)throw Error('Use npm run proof -- name');
if(profile==='night'&&(!live||meta.dirty))throw Error('Night requires --live and a clean checkout');
if(db.has('meta.json') && hash(JSON.stringify(db.read('meta.json')))!==hash(JSON.stringify(meta)))throw Error('Run inputs changed');
if(db.has('owner.json')){
  const pid=db.read('owner.json').pid;
  try{process.kill(pid,0);throw Error('Already running');}catch(e){if(e.code!=='ESRCH')throw e;}
  unlinkSync(db.file('owner.json'));
}
writeFileSync(db.file('owner.json'),JSON.stringify({pid:process.pid}),{flag:'wx'});
process.on('exit',()=>{if(db.has('owner.json')&&db.read('owner.json').pid===process.pid)unlinkSync(db.file('owner.json'));});
db.save('meta.json',meta);
const get=name=>db.read(name+'.json');
let opened=null;
const crew=async()=>opened??=await openCrew(db);
const valid=()=>get('control').decision.flat && get('before').decision.leak;
const stages={
  scout:()=>{
    const result=scout();
    if(!result.rows[0].lines.includes(3))throw Error('Scout could not locate the dispatch');
    db.save('eslint.json',result.rows.map(row=>({filePath:row.path,messages:row.messages})));
    return result;
  },
  control:()=>measure(db,'control',profile),
  before:()=>measure(db,'before',profile),
  detective:async()=>{
    const data=packet(db,get('control'),get('before'),get('scout'));
    db.save('packet.json',data);
    if(!valid())return {hypothesis:'inconclusive'};
    return detective(await crew(),db,()=>investigate(db,data,live,evaluateSpendBudget));
  },
  fixer:async()=>{
    if(!valid())return {mode:'inconclusive'};
    const result=await fixer(await crew(),db,()=>fix(db,get('packet'),get('detective'),live,evaluateSpendBudget));
    if(result.source){
      db.save('candidate.js',patch(result.source).next);
      db.event('fixer','candidate staged');
      await new Promise(resolve=>setTimeout(resolve,300));
    }
    return result;
  },
  after:async()=>{
    const candidate=get('fixer');
    if(!candidate.source)return {skipped:true};
    await verifier(await crew(),db,id);
    if(candidate.candidate!==hash(readFileSync(db.file('candidate.js'))))throw Error('Patch changed');
    return measure(db,'after',profile,candidate.source);
  },
  handoff:()=>{
    const candidate=get('fixer');
    const accepted=valid()&&get('after').decision?.flat===true&&candidate.oldPass===false&&candidate.newPass;
    const receipt={id,schema:2,status:accepted?'human review':valid()?'found, not fixed':'inconclusive',
      source:candidate.source,revision:meta.revision,merge:false,candidate:candidate.candidate};
    db.save('approval.json',receipt);
    const lines=samples(db,get('before'));
    const last=lines.at(-1);
    db.save('sonar-external.json',{rules:[{id:'SB001',name:'Resource retention in proxy middleware',
      description:'Measured queue growth with a healthy upstream',engineId:'slow-burn',cleanCodeAttribute:'LOGICAL',
      impacts:[{softwareQuality:'RELIABILITY',severity:'HIGH'}]}],
      issues:valid()?[{ruleId:'SB001',primaryLocation:{filePath:'fixtures/forward.js',
        textRange:{startLine:3},message:'Busy slots '+last.busy+', queue '+last.peak+' in the local regression fixture'}}]:[]});
    render(db);
    return receipt;
  }
};
const tools=new ToolRegistry();
const names=Object.keys(stages);
for(const name of names){
  tools.register(tool({name,description:'Run '+name,inputSchema:{},annotations:{idempotent:true},
    execute:async()=>{
      if(db.has(name+'.json'))return get(name);
      db.event(name,'start');
      try{
        const result=await stages[name]();
        db.save(name+'.json',result);
        db.event(name,'complete');
        return result;
      }catch(error){
        db.event(name,'stopped '+error.message.slice(0,140));
        throw error;
      }
    }}));
}
const workflow=defineWorkflow({id:'resource-proof-v2',name:'Slow Burn',
  steps:[inputStep(),...names.map(n=>toolStep(n,n,{arguments:{},timeoutMs:10000000})),
    outputStep('final',{inputFrom:'nodes.handoff.content'})]}).workflow;
const runner=new AgentWorkflowRunner({
  runtime:new OmegaRuntime({tools,providers:new ProviderRegistry()}),agents:[],
  journal:workflowRunStoreToolJournal(new FileWorkflowRunStore(db.file('omega.json')),id),
  onEvent(e){
    if(e.kind==='workflow.checkpointed')db.save('checkpoint.json',e.checkpoint);
    appendFileSync(db.file('omega-trace.jsonl'),JSON.stringify({at:new Date().toISOString(),
      kind:e.kind,node:e.nodeId,step:e.checkpoint?.superstep})+'\n',{flush:true});
  }
});
if(!db.has('handoff.json')){
  const cp=db.has('checkpoint.json')&&get('checkpoint');
  db.event('omega',cp?'resume':'start');
  try{
    if(cp)await runner.resume(workflow,{input:cp.state.input},{checkpoint:cp});
    else await runner.run(workflow,{input:{id}});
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
if(profile==='night'){
  try{console.log('Evidence copied to',exportRun(id).dest,'- review and commit it.');}
  catch(e){console.error('Evidence export did not run:',e.message,
    '- review any existing evidence folder first, then run npm run export --',id,'(add --replace only to overwrite it deliberately)');}
}

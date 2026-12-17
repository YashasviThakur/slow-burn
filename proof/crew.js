// Detective, Fixer and Verifier run as Omega agent processes, each with its own
// budget and memory scope in a society roster. Scout is not a crew member: it is a
// deterministic ESLint step in run.js, with no agent process and no budget.
// Member spend is recorded after a call returns, so a budget breach stops the
// process then; it cannot interrupt an in-flight external model call. The
// pre-call protection is the reservation and budget check in fix.js turn().
// The Verifier holds no model: it re-runs the frozen regression in a scratch copy of the
// repository, and Omega's ground-truth receipt decides whether the Fixer's claim is promoted.
import {cpSync,mkdirSync,symlinkSync,readFileSync,existsSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {defineHarness} from '@future-agi/omega-sdk';

// Everything the independent check needs, and nothing a candidate could rewrite.
export const SCRATCH_FILES=['package.json','proof/plan.json','proof/store.js','proof/fix.js','proof/regression.js',
  'fixtures/forward.js','src/repair.js','src/binaries.js'];

export function scratch(dir,id,repo=process.cwd()){
  for(const file of SCRATCH_FILES){
    mkdirSync(join(dir,file,'..'),{recursive:true});
    cpSync(join(repo,file),join(dir,file));
  }
  if(!existsSync(join(dir,'node_modules')))symlinkSync(resolve(repo,'node_modules'),join(dir,'node_modules'),'junction');
  const runs=join(dir,'runs',id);
  mkdirSync(runs,{recursive:true});
  for(const file of ['fixer.json','candidate.js'])cpSync(join(repo,'runs',id,file),join(runs,file));
  return dir;
}

const MEMBERS=[
  {name:'detective',duty:'Rank the cause from measured evidence'},
  {name:'fixer',duty:'Propose one guard line'},
  {name:'verifier',duty:'Re-run the frozen regression in a scratch copy'}
];
// Model spend is capped per member; the run-wide reservation in fix.js still applies.
const BUDGETS={detective:{maxCostUsd:0.06,maxWallMs:120000},fixer:{maxCostUsd:0.16,maxWallMs:300000},
  verifier:{maxCostUsd:0,maxWallMs:60000}};

export async function openCrew(db){
  const harness=await defineHarness({name:'slow-burn-crew',rootDir:db.file('crew'),sandbox:'local'}).start();
  const society=harness.defineSociety({name:'night-shift',members:MEMBERS});
  return {harness,society,close:()=>harness.stop()};
}

const usd=(db,labels)=>labels.reduce((sum,label)=>{
  const file=label+'.usage.json';
  return sum+(db.has(file)?(db.read(file).micros??0)/1e6:0);
},0);

async function member(crew,db,name,main){
  const process_=crew.harness.defineAgentProcess({name,duty:MEMBERS.find(m=>m.name===name).duty,
    societyId:crew.society.societyId,budget:{...BUDGETS[name],killOnExceeded:true},main});
  const result=await process_.start();
  const receipt={schema:2,member:name,processId:result.record.ref?.id??null,
    status:result.record.status??null,endReason:result.record.endReason??null,spend:result.record.spend??null,
    receipts:result.receipts.map(r=>({id:r.id,status:r.status})),
    promotions:result.promotions.map(p=>p.decision??p.outcome??null),
    error:result.error?.message??null};
  db.save(name+'.omega.json',receipt);
  if(result.error)throw result.error;
  return {value:result.value,receipt};
}

export async function detective(crew,db,investigate){
  return (await member(crew,db,'detective',async ctx=>{
    const result=await investigate();
    ctx.recordSpend({costUsd:usd(db,['detective'])});
    ctx.memory.append({text:'Leading cause: '+result.hypothesis,data:{hypothesis:result.hypothesis,
      confidence:result.confidence,origin:result.origin}},{kind:'claim',tags:['detective']});
    return result;
  })).value;
}

export async function fixer(crew,db,propose){
  return (await member(crew,db,'fixer',async ctx=>{
    const result=await propose();
    ctx.recordSpend({costUsd:usd(db,['try1','try2','try3'])});
    if(result.source)ctx.memory.append({text:'Candidate guard: '+result.source,
      data:{source:result.source,candidate:result.candidate,mode:result.mode}},{kind:'claim',tags:['fixer']});
    return result;
  })).value;
}

export async function verifier(crew,db,id){
  const {receipt}=await member(crew,db,'verifier',async ctx=>{
    scratch(ctx.workspace.rootDir,id);
    const check=await ctx.verify([process.execPath,'proof/regression.js',id]);
    ctx.memory.append({text:'Frozen regression in a scratch copy: '+check.status,data:{status:check.status}},
      {kind:check.status==='passed'?'lesson':'observe',tags:['verifier']});
    return check.status;
  });
  const passed=receipt.receipts.some(r=>r.status==='passed')&&receipt.promotions.includes('promote');
  if(!passed)throw Error('Verifier rejected the candidate');
  return receipt;
}

export function ledger(crew,db){
  const events=crew.society.ledger();
  db.save('crew.json',{schema:2,society:crew.society.societyId,
    roster:crew.society.roster().map(m=>({role:m.role??null,status:m.status})),events:events.length});
}

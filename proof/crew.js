// Detective, Fixer and Verifier run as Omega agent processes, each with its own budget,
// wall-clock limit, memory scope and file allowlist, in one society roster. Scout is not a
// crew member: it is a deterministic ESLint step in run.js, with no agent process and no budget.
//
// What each member owns:
//   Detective  ranks the cause from measurements and decides whether a repair is justified.
//              It can abstain, and an abstention stops the run before any repair is proposed.
//   Fixer      proposes one guard line and its own regression case, or abstains. It sees the
//              Detective's decision, the measurements and the source, and after a rejection only
//              the Verifier's redacted feedback. It never sees the Verifier's scenarios.
//   Verifier   holds no model. It re-runs the frozen regression, the Fixer's case and the
//              independent lifecycle scenarios (proof/lifecycle.js) in a scratch copy of the
//              repository; Omega's ground-truth receipt decides whether the claim is promoted.
//
// Work moves between members as society assignments that are completed with the content
// hashes of the artifacts each member produced, so the ledger shows who handed what to whom.
// Member spend is recorded after a call returns, so a budget breach stops the process then;
// the pre-call protection is the reservation and budget check in fix.js turn(). The member's
// wall-clock deadline aborts an in-flight Tirion call through ctx.signal.
import {cpSync,mkdirSync,symlinkSync,existsSync,readFileSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {open} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {defineHarness} from '@future-agi/omega-sdk';
import {root} from './store.js';

// Everything the independent check needs, and nothing a candidate could rewrite.
export const SCRATCH_FILES=['package.json','proof/plan.json','proof/store.js','proof/fix.js','proof/regression.js',
  'proof/grammar.js','proof/lifecycle.js','proof/detective.js','fixtures/forward.js','src/binaries.js'];

export function scratch(dir,id,repo=root){
  for(const file of SCRATCH_FILES){
    mkdirSync(join(dir,file,'..'),{recursive:true});
    cpSync(join(repo,file),join(dir,file));
  }
  if(!existsSync(join(dir,'node_modules')))symlinkSync(resolve(repo,'node_modules'),join(dir,'node_modules'),'junction');
  const runs=join(dir,'runs',id);
  mkdirSync(runs,{recursive:true});
  // The staged proposal (or, for runs made before staging, the final fixer.json) and the candidate.
  const proposal=existsSync(join(repo,'runs',id,'staged.json'))?'staged.json':'fixer.json';
  cpSync(join(repo,'runs',id,proposal),join(runs,'staged.json'));
  cpSync(join(repo,'runs',id,'candidate.js'),join(runs,'candidate.js'));
  return dir;
}

export const MEMBERS=[
  {name:'detective',duty:'Rank the cause from measured evidence and decide whether a repair is justified'},
  {name:'fixer',duty:'Propose one guard line and a regression case, or abstain'},
  {name:'verifier',duty:'Verify the candidate independently in a scratch copy'}
];
// Model spend is capped per member; the run-wide reservation in fix.js still applies.
export const BUDGETS={detective:{maxCostUsd:0.06,maxWallMs:120000},fixer:{maxCostUsd:0.16,maxWallMs:300000},
  verifier:{maxCostUsd:0,maxWallMs:90000}};

// Which run files each member may read and write. Anything else throws. The Verifier's full
// report (verify-N.json) is readable by the Verifier and the supervisor only, so held-out
// scenario names can never reach the Fixer through the run store.
// Reservations and usage are run-wide budget records: every model-using member reads them all
// so the cap and the spend limit hold across members.
const SHARED=['meta.json'];
const BUDGET_FILES=/^(detective|try\d)\.(reserved|usage)\.json$/;
export const ACCESS={
  detective:{read:[...SHARED,BUDGET_FILES,'packet.json',/^detective\./],write:[/^detective\./]},
  fixer:{read:[...SHARED,BUDGET_FILES,'packet.json','detective.json',/^try\d\./],
    write:[/^try\d\./]},
  verifier:{read:[...SHARED,'staged.json','candidate.js',/^verify-\d\.json$/],write:[/^verify-\d\.json$/]}
};
const allowed=(rules,name)=>rules.some(r=>typeof r==='string'?r===name:r.test(name));
export function scoped(db,member){
  const rules=ACCESS[member];
  const guard=(kind,name)=>{
    if(!allowed(rules[kind],name))throw Error('Access denied: '+member+' cannot '+kind+' '+name);
    return name;
  };
  return {...db,member,
    has:name=>db.has(guard('read',name)),
    read:name=>db.read(guard('read',name)),
    file:name=>db.file(guard('read',name)),
    save:(name,value)=>db.save(guard('write',name),value),
    event:(stage,detail)=>db.event(stage,detail)};
}

// Omega 1.5.0's local sandbox fsyncs its ownership directory after writing the ownership file.
// Windows refuses fsync on a directory handle (EPERM), so every agent process failed to start
// there. NTFS journals directory metadata, so on Windows that one call is skipped: only an EPERM,
// only from fsync, only on a handle that is a directory. File fsyncs are untouched.
let directorySyncShim=false;
export async function allowWindowsDirectorySync(platform=process.platform){
  if(platform!=='win32'||directorySyncShim)return false;
  const handle=await open(fileURLToPath(import.meta.url),'r');
  const proto=Object.getPrototypeOf(handle);
  await handle.close();
  const sync=proto.sync;
  proto.sync=async function(){
    try{return await sync.call(this);}
    catch(error){
      if(error?.code==='EPERM'&&error.syscall==='fsync'&&(await this.stat()).isDirectory())return;
      throw error;
    }
  };
  directorySyncShim=true;
  return true;
}

export async function openCrew(db){
  await allowWindowsDirectorySync();
  const harness=await defineHarness({name:'slow-burn-crew',rootDir:db.file('crew'),sandbox:'local'}).start();
  const society=harness.defineSociety({name:'night-shift',members:MEMBERS});
  return {harness,society,handoffs:[],close:()=>harness.stop()};
}

const usd=(db,labels)=>labels.reduce((sum,label)=>{
  const file=label+'.usage.json';
  return sum+(db.has(file)?(db.read(file).micros??0)/1e6:0);
},0);

// One governed hand-off: assign work to a roster member by role, run it as an agent process,
// and complete the assignment with the content hashes of the artifacts the member produced.
function assign(crew,role,description){
  const member=crew.society.roster().find(m=>m.role===role);
  const work=crew.society.assign({description},{memberId:member.process.id,withinCapacity:false});
  const scheduler=crew.harness.os.society(crew.society.societyId);
  scheduler.acceptAssignment(work.workItemId);
  scheduler.startAssignment(work.workItemId);
  return work;
}

async function member(crew,db,name,description,main,{label=name}={}){
  const work=assign(crew,name,description);
  const artifacts=[];
  const process_=crew.harness.defineAgentProcess({name,duty:MEMBERS.find(m=>m.name===name).duty,
    societyId:crew.society.societyId,budget:{...BUDGETS[name],killOnExceeded:true},
    main:async ctx=>{
      const value=await main(ctx);
      artifacts.push(await ctx.artifacts.put(JSON.stringify(value),{kind:'json',label}));
      return value;
    }});
  const result=await process_.start();
  const refs=artifacts.map(a=>a.id);
  crew.society.complete(work.workItemId,{evidenceRefs:refs});
  const handoff={workItemId:work.workItemId,to:name,label,description,assignee:work.assigneeId,
    process:result.record.ref?.id??null,status:result.record.status??null,artifacts:refs};
  crew.handoffs.push(handoff);
  const receipt={schema:3,member:name,label,workItemId:work.workItemId,processId:handoff.process,
    status:result.record.status??null,endReason:result.record.endReason??null,spend:result.record.spend??null,
    receipts:result.receipts.map(r=>({id:r.id,status:r.status})),
    promotions:result.promotions.map(p=>p.decision??p.outcome??null),artifacts:refs,
    error:result.error?.message??null};
  db.save(label+'.omega.json',receipt);
  if(result.error)throw result.error;
  return {value:result.value,receipt};
}

export async function detective(crew,db,investigate){
  return (await member(crew,db,'detective','Rank the cause of the measured busy-slot growth',async ctx=>{
    const result=await investigate(ctx);
    ctx.recordSpend({costUsd:usd(db,['detective'])});
    ctx.memory.append({text:'Leading cause: '+result.hypothesis+' ('+(result.decision??'no decision')+')',
      data:{hypothesis:result.hypothesis,confidence:result.confidence,decision:result.decision??null,origin:result.origin}},
      {kind:'claim',tags:['detective']});
    return result;
  })).value;
}

export async function fixer(crew,db,propose,{attempt=1}={}){
  return (await member(crew,db,'fixer','Propose a repair, attempt '+attempt,async ctx=>{
    const result=await propose(ctx);
    ctx.recordSpend({costUsd:usd(db,['try1','try2','try3'])});
    if(result.source)ctx.memory.append({text:'Candidate guard: '+result.source,
      data:{source:result.source,candidate:result.candidate,mode:result.mode,attempt}},{kind:'claim',tags:['fixer']});
    else ctx.memory.append({text:'No candidate: '+result.mode,data:{mode:result.mode,attempt}},{kind:'observe',tags:['fixer']});
    return result;
  },{label:attempt===1?'fixer':'fixer-'+attempt})).value;
}

// Returns {passed, report, receipt}. `report` is the full Verifier report, kept by the
// supervisor; callers pass only lifecycle.feedback(report.lifecycle) to the Fixer.
export async function verifier(crew,db,id,{attempt=1,prepare=dir=>scratch(dir,id),command=['proof/regression.js',id]}={}){
  let report=null;
  const {receipt}=await member(crew,db,'verifier','Verify candidate '+attempt+' independently',async ctx=>{
    prepare(ctx.workspace.rootDir);
    const check=await ctx.verify([process.execPath,...command]);
    const file=join(ctx.workspace.rootDir,'runs',id,'verification.json');
    report=existsSync(file)?JSON.parse(readFileSync(file,'utf8')):null;
    ctx.memory.append({text:'Independent verification: '+check.status,
      data:{status:check.status,visibleFailed:report?.lifecycle?.visibleFailed??null,
        heldoutFailed:report?.lifecycle?.heldoutFailed??null}},
      {kind:check.status==='passed'?'lesson':'observe',tags:['verifier']});
    return {status:check.status};
  },{label:attempt===1?'verifier':'verifier-'+attempt});
  const passed=receipt.receipts.some(r=>r.status==='passed')&&receipt.promotions.includes('promote');
  return {passed,report,receipt};
}

export function ledger(crew,db){
  const events=crew.society.ledger();
  db.save('crew.json',{schema:3,society:crew.society.societyId,
    roster:crew.society.roster().map(m=>({role:m.role??null,status:m.status})),events:events.length,
    handoffs:crew.handoffs});
}

// Three arms and a repair for the h3 target, with the same crew, spend cap and grammar.
// Usage: node proof/h3-run.js <id> [--live] [--draft] [--memory <file>]
// Each stage is saved; rerunning the same id resumes without repeating finished work.
import {mkdirSync,cpSync,symlinkSync,existsSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {evaluateSpendBudget} from '@future-agi/omega-core';
import {store,lock,root,plan} from './store.js';
import {turn} from './fix.js';
import {parseGuard} from './grammar.js';
import {trial,render} from './h3.js';
import {openLessons,asHistory} from './memory.js';
import {leakBefore,leakAfter} from './leaktest.js';
import {draftH3} from './h3-draft.js';
import {openCrew,detective,fixer,verifier,ledger,scoped} from './crew.js';
import {h3Detective} from './h3-detective.js';

const args=process.argv.slice(2);
const id=args[0]??'h3-'+Date.now();
const live=args.includes('--live');
const detectiveEnabled=args.includes('--detective');
if(detectiveEnabled&&!live)throw Error('--detective requires --live');
const memoryFile=args.includes('--memory')?args[args.indexOf('--memory')+1]:'';
const db=store(id);
process.on('exit',lock(db));
// Do not reuse stages produced under a different authorization policy.
if(db.has('fixer.json')||db.has('handoff.json')||db.has('detective.json')){
  const previous=db.has('meta.json')?db.read('meta.json'):{};
  if(Boolean(previous.detective)!==detectiveEnabled||(detectiveEnabled&&previous.live!==live))
    throw Error('Run ID already used with a different Detective policy');
}
db.save('meta.json',{id,target:'h3',live,...(detectiveEnabled?{detective:true}:{})});
const stage=async(name,work)=>{
  if(db.has(name+'.json'))return db.read(name+'.json');
  db.event(name,'start');
  const result=await work();
  db.save(name+'.json',result);
  db.event(name,'complete');
  return result;
};

export function checkProposal(text){
  let p;
  try{p=JSON.parse(text);}catch{throw Error('Proposal must be JSON');}
  if(p?.abstain===true&&typeof p.reason==='string')return {abstain:true,reason:p.reason.slice(0,400)};
  if(typeof p?.guard!=='string')throw Error('Proposal must be {guard} or {abstain,reason}');
  // The model may spell the action it means; the condition is all that is parsed.
  return {source:parseGuard(p.guard.replace(/return next\(\);\s*$/,'return;')).canonical};
}
const prompt=(measured,history)=>'You are the Fixer in an overnight reliability investigation of a Node.js service. '+
  'An Express-style middleware runs inside h3. Its code:\n  1 | export function middleware(req, res, next) {\n'+
  "  2 |   if (!res.destroyed) res.end('ok');\n  3 | }\n"+
  'h3 treats the request as finished when the middleware calls next(), or when the response later emits close. '+
  'Measured unsettled requests after each request: control '+JSON.stringify(measured.control.series)+
  ', clients that disconnected early '+JSON.stringify(measured.original.series)+'. '+
  'Propose ONE guard placed before line 2. It is written as if (CONDITION) return; and means: call next() and return. '+
  'CONDITION joins up to 3 of req.complete, req.destroyed, req.readableAborted, res.destroyed, res.writableEnded, '+
  'res.closed, res.headersSent with || or &&, each optionally negated with !, no parentheses. '+
  'Every live request must still be answered. '+
  (history.length?'An independent verifier rejected earlier candidates: '+JSON.stringify(history)+'. Do not repeat them. ':'')+
  'No tools, no Markdown. Output only JSON: {"guard":"..."} or {"abstain":true,"reason":"..."}.';

function scratch(dir){
  for(const file of ['package.json','proof/h3.js','proof/grammar.js','fixtures/h3-middleware.js']){
    mkdirSync(join(dir,file,'..'),{recursive:true});
    cpSync(join(root,file),join(dir,file));
  }
  if(!existsSync(join(dir,'node_modules')))symlinkSync(resolve(root,'node_modules'),join(dir,'node_modules'),'junction');
  mkdirSync(join(dir,'runs',id),{recursive:true});
  cpSync(join(root,'runs',id,'staged.json'),join(dir,'runs',id,'staged.json'));
}

const control=await stage('control',()=>trial());
const original=await stage('before',()=>trial({cancel:true}));
const reproduced=control.retained===0&&control.ok===control.count&&original.retained===original.count;
const lessons=memoryFile?openLessons(memoryFile):null;
const recalled=lessons?.recall('h3')??[];
let crew,assessment,repair;
const getCrew=async()=>crew??=await openCrew(db);
try{
assessment=detectiveEnabled&&reproduced?await stage('detective',async()=>{
  const evidence={control,original};
  db.save('detective.input.json',evidence);
  let received=false;
  try{
    const result=await detective(await getCrew(),db,ctx=>h3Detective(evidence,async(prompt,check)=>{
      const reply=await turn(scoped(db,'detective'),'detective',prompt+' No tools or Markdown. Output only JSON.',
        evaluateSpendBudget,{signal:ctx.signal,check});
      received=true;
      return reply;
    }));
    return received?result:{...result,origin:'unavailable'};
  }catch{
    return {origin:'unavailable',hypothesis:'unknown',confidence:'uncertain',decision:'abstain',reason:'Detective unavailable'};
  }finally{
    if(crew){
      ledger(crew,db);
      if(!db.has('detective.crew.json'))db.save('detective.crew.json',db.read('crew.json'));
    }
  }
}):null;
// Retain the Detective's ledger before a resumed run creates a new society.
if(detectiveEnabled&&assessment&&!db.has('detective.crew.json')){
  if(crew)ledger(crew,db);
  if(db.has('crew.json'))db.save('detective.crew.json',db.read('crew.json'));
}
repair=await stage('fixer',async()=>{
  if(!reproduced)return {mode:'inconclusive'};
  if(detectiveEnabled&&assessment?.decision!=='repair')return {mode:'detective abstained',reason:assessment?.reason};
  const crew=await getCrew();
  const history=asHistory(recalled),attempts=[];
    leakBefore(db,'h3');
    const limit=live?plan.maxAttempts:1;
    for(let attempt=1;attempt<=limit;attempt++){
      let proposal;
      try{
        proposal=await fixer(crew,db,async ctx=>{
          if(!live)return {mode:'recorded policy',source:'if (res.destroyed) return;'};
          const member=scoped(db,'fixer');
          const reply=await turn(member,'try'+attempt,prompt({control,original},history)+
            (assessment?' Detective assessment: '+JSON.stringify(assessment)+'.':'')+
            ' No tools or Markdown. Output only JSON.',evaluateSpendBudget,
            {signal:ctx.signal,check:checkProposal});
          const checked=checkProposal(reply.text);
          return checked.abstain?{mode:'abstained',reason:checked.reason}:{mode:'Tirion',source:checked.source};
        },{attempt});
      }catch(error){
        attempts.push({attempt,mode:'unusable',reason:String(error.message).slice(0,160)});
        continue;
      }
      attempts.push({attempt,mode:proposal.mode,source:proposal.source??null});
      if(!proposal.source)return {mode:proposal.mode,reason:proposal.reason,attempts};
      if(recalled.some(l=>l.guard===proposal.source)){
        db.event('verifier','candidate '+attempt+' was already rejected in an earlier run; not re-verified');
        continue;
      }
      db.save('staged.json',{source:proposal.source});
      db.save('candidate.js',render(proposal.source));
      const checked=await verifier(crew,db,id,{attempt,prepare:scratch,command:['proof/h3.js',id]});
      db.save('verify-'+attempt+'.json',{attempt,passed:checked.passed,lifecycle:checked.report?.lifecycle??null});
      attempts.at(-1).verified=checked.passed;
      if(checked.passed)leakAfter(db,'h3',proposal.source);
      if(checked.passed)return {...proposal,line:render(proposal.source),verified:true,attempts,recalled:recalled.length};
      const l=checked.report?.lifecycle;
      const lesson={target:'h3',guard:proposal.source,visibleFailed:l?.visibleFailed??null,heldoutFailed:l?.heldoutFailed??null};
      lessons?.remember(lesson);
      history.push(...asHistory([lesson]));
    }
    return {mode:'found, not fixed',attempts,recalled:recalled.length};
});
}finally{
  if(crew){try{ledger(crew,db);}finally{await crew.close();}}
}
const after=repair.verified?await stage('after',()=>trial({source:repair.source,cancel:true})):null;
lessons?.close();
const accepted=after?.retained===0&&after.started===after.count;
const handoff=await stage('handoff',()=>({id,target:'h3',merge:false,
  status:accepted?'human review':reproduced?'found, not fixed':'inconclusive',
  retained:{control:control.retained,original:original.retained,repaired:after?.retained??null},
  repair:repair.line??null,mode:repair.mode,attempts:repair.attempts??[],recalledLessons:recalled.length,
  ...(detectiveEnabled?{detective:assessment}: {})}));
console.log(handoff.status,JSON.stringify(handoff.retained),handoff.repair??'');
if(handoff.status!=='human review')process.exitCode=1;
// Only a live model candidate that passed verification is ever proposed.
else if(args.includes('--draft')&&handoff.mode==='Tirion')
  console.log(await draftH3({...db,id},repair.source));

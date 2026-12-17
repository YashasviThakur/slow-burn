// Generalisation and control experiments. Every fixture in eval/cases.json goes through the
// same pipeline as a real run: measure a control and an original arm, let the Detective decide,
// let a proposer suggest a guard, apply it to the fixture, verify it with the independent
// lifecycle scenarios (held-out ones included), and measure the repaired fixture again.
//
//   node eval/run.js [--providers reference,enumerate,abstain] [--out evidence/eval]
//
// Proposers:
//   reference   the reporter's guard, inserted before the line Scout flags. A fixed answer.
//   enumerate   blind search: the first guard of the grammar (up to two conditions) that passes
//               the in-memory regression and the two visible scenarios. No model, no knowledge.
//   abstain     never proposes anything. The floor.
//   tirion      the live Fixer prompt (proof/fix.js fixPrompt) over the fixture's own source, with
//               up to three attempts and the same redacted Verifier feedback as a real run. It
//               spends model budget, so it runs only when asked for, and stops at --max-usd
//               (default 1.00). Every other proposer is free and repeatable.
import {readFileSync,writeFileSync,mkdtempSync,mkdirSync,rmSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {tmpdir} from 'node:os';
import {pathToFileURL} from 'node:url';
import {trial} from './trial.js';
import {root} from '../proof/store.js';
import {decide} from '../proof/detective.js';
import {scan} from '../proof/scout.js';
import {insert,regression,RECORDED_PROPOSAL,fixPrompt,tirion,checkCase} from '../proof/fix.js';
import {plan} from '../proof/store.js';
import {parseGuard,guarded,enumerate} from '../proof/grammar.js';
import {verifyLifecycle,SCENARIOS} from '../proof/lifecycle.js';

const args=process.argv.slice(2);
const opt=(name,fallback)=>{const i=args.indexOf('--'+name);return i>=0?args[i+1]:fallback;};
const providers=opt('providers','reference,enumerate,abstain').split(',');
const out=resolve(root,opt('out','evidence/eval'));
const only=opt('only',null);
const cases=JSON.parse(readFileSync(join(root,'eval/cases.json'),'utf8')).cases.filter(c=>!only||c.name===only);
const work=mkdtempSync(join(tmpdir(),'sb-eval-'));
let counter=0;

async function load(source){
  const file=join(work,'candidate-'+(++counter)+'.mjs');
  writeFileSync(file,source);
  return (await import(pathToFileURL(file).href)).handler;
}
const visible=SCENARIOS.filter(s=>s.visible);
const maxUsd=Number(opt('max-usd','1'));
let spentUsd=0,calls=0;
const lesson=(guard,line,report)=>({guard,line,rejected:{visibleFailed:report.visibleFailed,heldoutFailed:report.heldoutFailed,
  visible:report.results.filter(r=>r.visible&&!r.passed).map(r=>({id:r.id,failures:r.failures}))}});
const shortlist=enumerate(2).filter(g=>regression(guarded(parseGuard(g))));

// Each proposer gets the same budget as the Fixer in a run: up to plan.maxAttempts candidates,
// each judged by the full Verifier, and only the redacted lesson back after a rejection.
async function judge(source,line,guard){
  const app=await load(insert(source,line,guard));
  return {app,report:await verifyLifecycle(app,parseGuard(guard))};
}
const propose={
  reference:async({source,line})=>({guard:JSON.parse(RECORDED_PROPOSAL).guard,line,tried:1,
    ...await judge(source,line,JSON.parse(RECORDED_PROPOSAL).guard)}),
  abstain:async()=>null,
  // Blind search: the grammar's guards that pass the in-memory regression, in a fixed order.
  enumerate:async({source,line})=>{
    let last=null;
    for(let tried=1;tried<=Math.min(plan.maxAttempts,shortlist.length);tried++){
      last={guard:shortlist[tried-1],line,tried,...await judge(source,line,shortlist[tried-1])};
      if(last.report.passed)return last;
    }
    return last;
  },
  tirion:async({source,line,evidence,detective})=>{
    const history=[];let last=null;
    for(let tried=1;tried<=plan.maxAttempts;tried++){
      if(spentUsd>=maxUsd)return last??{guard:null,tried:tried-1,stopped:'budget'};
      let text;
      try{
        const r=await tirion(fixPrompt({evidence,detective,flagged:[line],history,source}));
        calls++;spentUsd+=(r.micros??50000)/1e6;text=r.text;
      }catch(error){history.push({attempt:tried,rejected:{reason:'no usable output'}});continue;}
      let p;
      try{
        p=JSON.parse(text);
        if(p.abstain===true)return {guard:null,tried,abstained:p.reason};
        parseGuard(p.guard);checkCase(p.case);
      }catch(error){history.push({attempt:tried,rejected:{reason:String(error.message).slice(0,120)}});continue;}
      const at=Number.isInteger(p.line)?p.line:line;
      try{last={guard:parseGuard(p.guard).canonical,line:at,tried,...await judge(source,at,parseGuard(p.guard).canonical)};}
      catch(error){history.push({attempt:tried,rejected:{reason:String(error.message).slice(0,120)}});continue;}
      if(last.report.passed)return last;
      history.push(lesson(last.guard,at,last.report));
    }
    return last??{guard:null,tried:plan.maxAttempts};
  }
};

const results=[];
for(const c of cases){
  const source=readFileSync(join(root,'eval/fixtures',c.name+'.mjs'),'utf8');
  const handler=await load(source);
  const control=await trial(handler,{arm:'control',upstream:c.upstream});
  const original=await trial(handler,{arm:'original',upstream:c.upstream});
  const detective=decide({control:control.evidence,original:original.evidence},null,'deterministic');
  const flagged=scan(source).map(m=>m.line);
  const row={name:c.name,expect:c.expect,upstream:c.upstream,
    measured:{control:control.decision,original:original.decision,late:original.evidence.late},
    scout:flagged,detective:{hypothesis:detective.hypothesis,decision:detective.decision,consistent:detective.consistent},
    providers:{}};
  for(const name of providers){
    const r={proposed:null,verified:false,afterFlat:null,heldoutFailed:null,visibleFailed:null,tried:0,outcome:null};
    if(detective.decision!=='repair')r.outcome='abstained (Detective)';
    else if(!flagged.length)r.outcome='abstained (no dispatch located)';
    else{
      const evidence={control:control.evidence,original:original.evidence};
      const proposal=await propose[name]({source,line:flagged[0],evidence,detective});
      r.tried=proposal?.tried??0;
      if(!proposal?.guard)r.outcome='abstained (Fixer)';
      else{
        r.proposed=proposal.guard;
        const {report,app}=proposal;
        Object.assign(r,{verified:report.passed,visibleFailed:report.visibleFailed,heldoutFailed:report.heldoutFailed});
        if(report.passed){
          const after=await trial(app,{arm:'original',upstream:c.upstream});
          r.afterFlat=after.decision.flat;
        }
        r.outcome=r.verified&&r.afterFlat?'repaired':r.verified?'verified, not flat after':
          'rejected by Verifier after '+r.tried+' attempt'+(r.tried===1?'':'s');
      }
    }
    // Correct means: a fixable defect is repaired and verified; anything else is left alone.
    r.correct=c.expect==='repair'?r.outcome==='repaired':!r.proposed&&detective.decision!=='repair';
    row.providers[name]=r;
  }
  results.push(row);
  console.log(c.name.padEnd(26),c.expect.padEnd(8),detective.decision.padEnd(8),
    providers.map(p=>p+':'+row.providers[p].outcome).join('  '));
}

// How much the held-out scenarios matter: every shortlisted guard against the reporter fixture.
let overfit=null;
if(!only||only==='leak-reporter'){
  const source=readFileSync(join(root,'eval/fixtures/leak-reporter.mjs'),'utf8');
  const line=scan(source)[0].line;
  const rows=[];
  for(const guard of shortlist){
    const app=await load(insert(source,line,guard));
    const r=await verifyLifecycle(app,parseGuard(guard));
    rows.push({guard,visibleFailed:r.visibleFailed,heldoutFailed:r.heldoutFailed,passed:r.passed});
  }
  overfit={shortlisted:shortlist.length,grammarSize:enumerate(2).length,
    passVisible:rows.filter(r=>r.visibleFailed===0).length,
    passVisibleFailHeldout:rows.filter(r=>r.visibleFailed===0&&!r.passed).length,
    passAll:rows.filter(r=>r.passed).length,guards:rows};
}

const by=expect=>results.filter(r=>r.expect===expect);
const rate=(list,test)=>({k:list.filter(test).length,n:list.length});
const metrics=Object.fromEntries(providers.map(p=>[p,{
  correctDiagnosis:rate(results,r=>r.expect==='repair'?r.detective.decision==='repair':r.detective.decision==='abstain'),
  repaired:rate(by('repair'),r=>r.providers[p].outcome==='repaired'),
  falsePositives:rate([...by('healthy'),...by('abstain')],r=>Boolean(r.providers[p].proposed)),
  correctAbstention:rate(by('abstain'),r=>!r.providers[p].proposed&&r.detective.decision==='abstain'),
  heldoutRejections:results.filter(r=>r.providers[p].heldoutFailed>0).length,
  correctOverall:rate(results,r=>r.providers[p].correct),
  scoutLocated:rate(by('repair'),r=>r.scout.length>0),
  scoutFlagsOnHealthy:rate(by('healthy'),r=>r.scout.length>0),
  modelCalls:p==='tirion'?calls:0,
  modelCostUsd:p==='tirion'?+spentUsd.toFixed(4):0,
  costPerVerifiedRepairUsd:p==='tirion'?(results.filter(r=>r.providers[p].outcome==='repaired').length?
    +(spentUsd/results.filter(r=>r.providers[p].outcome==='repaired').length).toFixed(4):null):0
}]));
const report={schema:1,node:process.version,platform:process.platform,fixtures:results.length,
  note:'Synthetic local fixtures, n per class shown as k/n. Not evidence about production services.',
  metrics,overfit,results};
mkdirSync(out,{recursive:true});
writeFileSync(join(out,only?'results-'+only+'.json':'results.json'),JSON.stringify(report,null,2)+'\n');
rmSync(work,{recursive:true,force:true});
console.log(JSON.stringify(metrics,null,1));
if(overfit)console.log('overfit',{...overfit,guards:undefined});

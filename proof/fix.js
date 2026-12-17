import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {mkdtempSync,readFileSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {binary} from '../src/binaries.js';
import {compileGuard} from '../src/repair.js';
import {forward} from '../fixtures/forward.js';
import {hash,plan} from './store.js';

export function samples(db,arm){
  return readFileSync(db.file(arm.file),'utf8').trim().split('\n').map(line=>JSON.parse(line));
}
export function packet(db,control,before,scout){
  const compact=arm=>{
    const rows=samples(db,arm).filter(s=>!s.warmup);
    return {busy:rows.map(r=>r.busy),queue:rows.map(r=>r.peak),
      normalErrors:rows.reduce((n,r)=>n+r.errors,0),late:rows.at(-1).late,
      directHealthy:arm.decision.upstream,slope:arm.decision.slope,r2:arm.decision.r2};
  };
  return {schema:2,flaggedLine:scout.rows[0].lines[0],
    code:'return proxy.web(req, res, options);',control:compact(control),original:compact(before),
    difference:'Trigger clients disconnect while async middleware is pending. ServerResponse may close before dispatch.'};
}
export function regression(fn){
  const calls=[];
  const proxy={web(...args){calls.push(args);return 42;}};
  const req={complete:true,destroyed:true};
  const options={};
  fn(proxy,req,{destroyed:true,writableEnded:false},options);
  if(calls.length)return false;
  const open={destroyed:false,writableEnded:false};
  return fn(proxy,req,open,options)===42 && calls.length===1 &&
    calls[0][0]===req && calls[0][1]===open && calls[0][2]===options;
}
const path='fixtures/forward.js';
export function checkPatch(change){
  if(Object.keys(change).length!==1 || typeof change[path]!=='string')throw Error('Scope violation');
  const old=readFileSync(path,'utf8').replaceAll('\r\n','\n');
  const next=change[path];
  const line=next.split('\n')[2];
  const source=line?.trim();
  if(!source || source.length>96 || next!==old.replace('  return proxy.web','  '+source+'\n  return proxy.web'))
    throw Error('Diff must add one guard line');
  const candidate=compileGuard(source);
  const red=regression(forward),green=regression(candidate);
  if(red||!green)throw Error('Regression did not discriminate');
  return {path,source,original:hash(old),candidate:hash(next),oldPass:red,newPass:green};
}
export function patch(source){
  const old=readFileSync(path,'utf8').replaceAll('\r\n','\n');
  const next=old.replace('  return proxy.web','  '+source+'\n  return proxy.web');
  return {change:checkPatch({[path]:next}),next};
}

const execute=promisify(execFile);
export async function turn(db,label,prompt,budget){
  // Reserve before spawning. An uncertain call after a crash counts against the cap.
  const started=label+'.reserved.json',done=label+'.turn.json';
  if(db.has(done))return db.read(done);
  if(db.has(started))throw Error('Interrupted call already charged');
  const labels=['detective','try1','try2','try3'];
  if(!labels.includes(label)||labels.filter(l=>db.has(l+'.reserved.json')).length>=plan.maxCalls)
    throw Error('Model request cap reached');
  const reserved=labels.filter(l=>db.has(l+'.reserved.json')).length;
  const decision=budget({policy:{mode:'block',maxRunUsd:0.20},
    spent:{inputTokens:0,outputTokens:0,totalTokens:0,usd:reserved*0.05},
    estimate:{inputTokens:20000,reservedOutputTokens:1200,totalTokens:21200,usd:0.05}});
  if(decision.status!=='ok')throw Error('Run budget exhausted');
  db.save(started,{at:new Date().toISOString(),promptHash:hash(prompt)});
  db.event(label,'Tirion launch reserved');
  try{
    const cwd=mkdtempSync(join(tmpdir(),'sb-evidence-'));
    const {stdout}=await execute(binary('tirion'),[
      '--build-provider-profile','chatgpt','--no-memory-auto-save','--deny-tool','*',
      '--access','manual','--prompt-permission-mode','fail-on-ask','--max-model-requests','1',
      '--max-output-tokens','1200','--timeout','60','--format','result-json','--prompt',prompt
    ],{cwd,windowsHide:true,timeout:75000,maxBuffer:1500000});
    const r=JSON.parse(stdout);
    if(r.outcome?.status!=='completed'||!r.final_text)throw Error('Incomplete');
    const result={text:r.final_text.trim().slice(0,1200),model:r.effective_model,
      micros:r.usage?.session?.estimated_usd_micros??null};
    // Only structured non-secret responses are stored. Never persist CLI session details.
    db.save(label+'.usage.json',{micros:result.micros});
    if(label==='detective'){
      const choice=JSON.parse(result.text);
      if(!['dispatch','capacity','upstream','unknown'].includes(choice.hypothesis))throw Error('Invalid rank');
      result.text=choice.hypothesis;
    }else{
      patch(result.text);
    }
    db.save(done,result);
    db.event(label,'validated output');
    return result;
  }catch(error){
    const code=error.killed?143:Number(error.code)||1;
    db.event(label,code===143?'timeout':code===75?'provider unavailable':'rejected or incomplete');
    throw Error('Tirion unavailable or invalid output');
  }
}
export async function investigate(db,evidence,live,budget){
  let rank='dispatch',origin='deterministic';
  if(live){
    try{
      const result=await turn(db,'detective','Rank the leading cause of this Node proxy regression: dispatch after close, inadequate capacity, upstream failure, or unknown. No tools. Return only JSON {"hypothesis":"dispatch|capacity|upstream|unknown"} using one value. '+JSON.stringify(evidence),budget);
      rank=result.text;
      origin='Tirion';
    }catch{origin='local fallback';}
  }
  const supports=evidence.original.late>0 && !evidence.control.normalErrors;
  return {schema:2,origin,hypothesis:rank,confidence:supports && rank==='dispatch'?'high':'uncertain',
    supporting:['late attempts: '+evidence.original.late,'control errors: '+evidence.control.normalErrors],
    contradicting:evidence.original.directHealthy?['upstream outage contradicted by direct probes']:['direct failure'],
    alternatives:['dispatch','capacity','upstream'].filter(h=>h!==rank)};
}
export async function fix(db,evidence,rank,live,budget){
  if(!live)return {mode:'recorded policy',...patch('if (res.destroyed || res.writableEnded) return;').change};
  for(let attempt=1;attempt<=plan.maxAttempts;attempt++){
    try{
      const response=await turn(db,'try'+attempt,
        'Propose one guard before the indicated Node line. No tools or Markdown. Output only if (FIELD) return; or if (FIELD || FIELD) return; Allowed fields req.complete, req.destroyed, res.destroyed, res.writableEnded. A completed request can still need its response. Evidence: '+
        JSON.stringify({rank,evidence}),budget);
      return {mode:'Tirion',attempt,...patch(response.text).change};
    }catch{db.event('fixer','attempt '+attempt+' unavailable');}
  }
  return {mode:'found, not fixed'};
}

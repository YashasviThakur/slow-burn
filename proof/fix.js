import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {mkdtempSync,readFileSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {binary} from '../src/binaries.js';
import {forward} from '../fixtures/forward.js';
import {hash,plan,root} from './store.js';
import {parseGuard,guarded,FIELDS,MAX_LITERALS} from './grammar.js';
import {decide,checkRank,rankPrompt} from './detective.js';

export function samples(db,arm){
  return readFileSync(db.file(arm.file),'utf8').trim().split('\n').map(line=>JSON.parse(line));
}
// The Detective's packet: measurements only. Schema 3 removed the earlier free-text
// "difference" field, which told the Detective the cause before it ranked anything.
export function packet(db,control,before,scout){
  const compact=arm=>{
    const rows=samples(db,arm).filter(s=>!s.warmup);
    return {busy:rows.map(r=>r.busy),queue:rows.map(r=>r.peak),
      normalErrors:rows.reduce((n,r)=>n+r.errors,0),late:rows.at(-1).late,
      directHealthy:arm.decision.upstream,slope:arm.decision.slope,r2:arm.decision.r2};
  };
  return {schema:3,flaggedLine:scout.rows[0].lines[0],
    code:'return proxy.web(req, res, options);',control:compact(control),original:compact(before)};
}

// Lifecycle flags of a real Node request at the dispatch point, captured on Node 24
// (docs/claude-handoff.md lists them). Every grammar field is set, so a guard written with
// any allowed field is judged on realistic objects rather than on missing properties.
const CANCELLED={req:{complete:true,destroyed:true,readableAborted:true},
  res:{destroyed:true,writableEnded:false,closed:true,headersSent:false}};
const OPEN={req:{complete:true,destroyed:false,readableAborted:false},
  res:{destroyed:false,writableEnded:false,closed:false,headersSent:false}};
export function regression(fn){
  const calls=[];
  const proxy={web(...args){calls.push(args);return 42;}};
  const options={};
  fn(proxy,{...CANCELLED.req},{...CANCELLED.res},options);
  if(calls.length)return false;
  const req={...OPEN.req},open={...OPEN.res};
  return fn(proxy,req,open,options)===42 && calls.length===1 &&
    calls[0][0]===req && calls[0][1]===open && calls[0][2]===options;
}

// A regression case is data, not code: lifecycle booleans and whether the request should
// still reach the upstream. Schema 2 cases set four flags; schema 3 cases set all seven.
const sameKeys=(value,keys)=>Object.keys(value).length===keys.length&&keys.every(k=>Object.hasOwn(value,k));
const CASE_V2={req:['complete','destroyed'],res:['destroyed','writableEnded']};
const CASE_V3={req:['complete','destroyed','readableAborted'],res:['destroyed','writableEnded','closed','headersSent']};
const isObject=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
export function checkCase(value){
  if(!isObject(value)||!sameKeys(value,['forward','req','res'])||typeof value.forward!=='boolean')
    throw Error('Case must be {req,res,forward}');
  const shape=[CASE_V3,CASE_V2].find(s=>isObject(value.req)&&isObject(value.res)&&
    sameKeys(value.req,s.req)&&sameKeys(value.res,s.res));
  const out={forward:value.forward};
  for(const side of ['req','res']){
    const fields=(shape??CASE_V2)[side],given=value[side];
    if(!shape||!fields.every(f=>typeof given[f]==='boolean'))
      throw Error('Case '+side+' must set exactly '+CASE_V2[side].join(' and ')+
        ' (or all of '+CASE_V3[side].join(', ')+') as booleans');
    out[side]=Object.fromEntries(fields.map(f=>[f,given[f]]));
  }
  return out;
}
// A schema 2 case leaves three flags unset. Fill them the way Node sets them: a destroyed
// response is closed, an ended response has sent headers, and a destroyed request whose
// response was never ended was aborted.
export function expandCase(c){
  return {forward:c.forward,
    req:{readableAborted:c.req.destroyed&&!c.res.writableEnded,...c.req},
    res:{closed:c.res.destroyed,headersSent:c.res.writableEnded,...c.res}};
}
export function runCase(fn,c){
  const calls=[],full=expandCase(c);
  fn({web(...args){calls.push(args);return 42;}},{...full.req},{...full.res},{});
  return (calls.length>0)===c.forward;
}

const path='fixtures/forward.js';
export const DISPATCH_LINE=3;
const original=()=>readFileSync(join(root,path),'utf8').replaceAll('\r\n','\n');

const OPTIONAL=['line','rationale','evidence','confidence'];
export function checkProposal(text){
  let proposal;
  try{proposal=JSON.parse(text);}catch{throw Error('Proposal must be JSON');}
  if(isObject(proposal)&&proposal.abstain===true){
    if(!sameKeys(proposal,['abstain','reason'])||typeof proposal.reason!=='string'||!proposal.reason.trim())
      throw Error('An abstention must be exactly {abstain,reason}');
    return {abstain:true,reason:proposal.reason.trim().slice(0,400)};
  }
  if(!isObject(proposal)||typeof proposal.guard!=='string'||!Object.hasOwn(proposal,'case')||
    Object.keys(proposal).some(k=>!['guard','case',...OPTIONAL].includes(k)))
    throw Error('Proposal must be {guard,case} with optional line, rationale, evidence and confidence, or {abstain,reason}');
  if(proposal.line!==undefined&&!Number.isInteger(proposal.line))throw Error('line must be an integer');
  if(proposal.rationale!==undefined&&(typeof proposal.rationale!=='string'||proposal.rationale.length>600))
    throw Error('rationale must be a short string');
  if(proposal.evidence!==undefined&&(!Array.isArray(proposal.evidence)||proposal.evidence.length>6||
    !proposal.evidence.every(e=>typeof e==='string'&&e.length<=200)))throw Error('evidence must be up to six short strings');
  if(proposal.confidence!==undefined&&!['high','medium','low'].includes(proposal.confidence))
    throw Error('confidence must be high, medium or low');
  const parsed=parseGuard(proposal.guard);
  const {change,next}=patch(parsed.canonical,proposal.line??DISPATCH_LINE);
  const testCase=checkCase(proposal.case);
  // The case must fail on the frozen original and pass on the candidate, or it tests nothing.
  if(runCase(forward,testCase)||!runCase(guarded(parsed),testCase))throw Error('Case does not catch the leak');
  const extra=Object.fromEntries(['rationale','evidence','confidence'].filter(k=>proposal[k]!==undefined).map(k=>[k,proposal[k]]));
  return {change:{...change,case:testCase,...extra},next};
}
export const RECORDED_PROPOSAL=JSON.stringify({guard:'if (res.destroyed || res.writableEnded) return;',
  case:{req:{complete:true,destroyed:true},res:{destroyed:true,writableEnded:false},forward:false}});

// Insert one guard line before `line` (1-based), with that line's indentation. Inserting
// before line 3 of the fixture gives byte-for-byte the schema 2 candidates.
export function insert(old,line,source){
  const lines=old.split('\n');
  if(!Number.isInteger(line)||line<2||line>lines.length)throw Error('Guard line is outside the file');
  const indent=/^\s*/.exec(lines[line-1])[0];
  return [...lines.slice(0,line-1),indent+source,...lines.slice(line-1)].join('\n');
}
export function checkPatch(change,line=DISPATCH_LINE){
  if(Object.keys(change).length!==1 || typeof change[path]!=='string')throw Error('Scope violation');
  const old=original();
  const next=change[path];
  const source=next.split('\n')[line-1]?.trim();
  if(!source || source.length>96 || next!==insert(old,line,source) || !/proxy\.web\(/.test(next.split('\n')[line]??''))
    throw Error('Diff must add one guard line directly before the dispatch');
  const parsed=parseGuard(source);
  if(parsed.canonical!==source)throw Error('Guard must be written in canonical form');
  const red=regression(forward),green=regression(guarded(parsed));
  if(red||!green)throw Error('Regression did not discriminate');
  return {path,source,line,original:hash(old),candidate:hash(next),oldPass:red,newPass:green};
}
export function patch(source,line=DISPATCH_LINE){
  const canonical=parseGuard(source).canonical;
  const next=insert(original(),line,canonical);
  return {change:checkPatch({[path]:next},line),next};
}

// Tirion runs with a scrubbed environment: no repository, scanner, cloud or evaluation tokens.
const SCRUB=/^(SONAR_|GH_|GITHUB_|NPM_|NODE_AUTH_TOKEN|AWS_|AZURE_|GOOGLE_|GCP_|FI_|FUTURE_AGI|SLOW_BURN_GH|SLOW_BURN_GIT)/i;
export function workerEnv(env=process.env){
  return Object.fromEntries(Object.entries(env).filter(([k])=>!SCRUB.test(k)));
}

const execute=promisify(execFile);
export const LABELS=['detective','try1','try2','try3'];
// One Tirion call with the run's fixed flags: no tools, one model request, bounded output and time.
export async function tirion(prompt,{signal}={}){
  const cwd=mkdtempSync(join(tmpdir(),'sb-evidence-'));
  const {stdout}=await execute(binary('tirion'),[
    '--build-provider-profile','chatgpt','--no-memory-auto-save','--deny-tool','*',
    '--access','manual','--prompt-permission-mode','fail-on-ask','--max-model-requests','1',
    '--max-output-tokens','1200','--timeout','60','--format','result-json','--prompt',prompt
  ],{cwd,windowsHide:true,timeout:75000,maxBuffer:1500000,env:workerEnv(),signal});
  const r=JSON.parse(stdout);
  if(r.outcome?.status!=='completed'||!r.final_text)throw Error('Incomplete');
  return {text:r.final_text.trim().slice(0,1500),model:r.effective_model,
    micros:r.usage?.session?.estimated_usd_micros??null};
}

export async function turn(db,label,prompt,budget,{signal,check=checkProposal}={}){
  // Reserve before spawning. An uncertain call after a crash counts against the cap.
  const started=label+'.reserved.json',done=label+'.turn.json';
  if(db.has(done))return db.read(done);
  if(db.has(started))throw Error('Interrupted call already charged');
  if(!LABELS.includes(label)||LABELS.filter(l=>db.has(l+'.reserved.json')).length>=plan.maxCalls)
    throw Error('Model request cap reached');
  // Charge actual recorded usage where we have it, and the per-call estimate for
  // every reservation whose usage is unknown (including one interrupted by a crash).
  const spentUsd=LABELS.reduce((sum,l)=>{
    if(db.has(l+'.usage.json'))return sum+(db.read(l+'.usage.json').micros??0)/1e6;
    return sum+(db.has(l+'.reserved.json')?0.05:0);
  },0);
  const decision=budget({policy:{mode:'block',maxRunUsd:0.20},
    spent:{inputTokens:0,outputTokens:0,totalTokens:0,usd:spentUsd},
    estimate:{inputTokens:20000,reservedOutputTokens:1200,totalTokens:21200,usd:0.05}});
  if(decision.status!=='ok')throw Error('Run budget exhausted');
  db.save(started,{at:new Date().toISOString(),promptHash:hash(prompt)});
  db.event(label,'Tirion launch reserved');
  try{
    const result=await tirion(prompt,{signal});
    // Only structured non-secret responses are stored. Never persist CLI session details.
    db.save(label+'.usage.json',{micros:result.micros});
    check(result.text);
    db.save(done,result);
    db.event(label,'validated output');
    return result;
  }catch(error){
    const aborted=error.name==='AbortError'||signal?.aborted;
    const code=aborted?130:error.killed?143:Number(error.code)||1;
    db.event(label,aborted?'stopped by supervisor':code===143?'timeout':code===75?'provider unavailable':'rejected or incomplete');
    // Keep the checked reason (never the raw output) so the Fixer can be told why it failed.
    if(db.has(started)&&!db.has(label+'.rejected.json'))
      db.save(label+'.rejected.json',{reason:String(error.message??error).slice(0,200)});
    throw Error('Tirion unavailable or invalid output');
  }
}

export async function investigate(db,evidence,live,budget,opts={}){
  if(!live)return decide(evidence,null,'deterministic');
  try{
    const result=await turn(db,'detective',rankPrompt(evidence),budget,{...opts,check:checkRank});
    return decide(evidence,checkRank(result.text),'Tirion');
  }catch{
    // The measurement ranking stands in. It is labelled as such and still abstains unless
    // the measurements leave a single consistent explanation.
    return decide(evidence,null,'local fallback');
  }
}

export function numbered(text){
  return text.split('\n').map((l,i)=>String(i+1).padStart(3)+' | '+l).join('\n');
}
export function fixPrompt({evidence,detective,flagged,history=[],source=original()}){
  return 'You are the Fixer in an overnight reliability investigation of a Node.js proxy service. '+
    'The Detective concluded: '+JSON.stringify({hypothesis:detective.hypothesis,supporting:detective.supporting})+'. '+
    'Measurements from the control and original arms: '+JSON.stringify({control:evidence.control,original:evidence.original})+'. '+
    'The application file, with line numbers:\n'+numbered(source)+'\n'+
    'A static scan flagged line(s) '+JSON.stringify(flagged)+'. '+
    'Propose a repair as ONE guard line inserted before a line of your choice. Grammar: if (CONDITION) return; '+
    'where CONDITION joins up to '+MAX_LITERALS+' conditions with || or && (no parentheses), each optionally negated with !, '+
    'using only these fields: '+Object.keys(FIELDS).join(', ')+'. Required behaviour: dispatch only while the client can still receive a response. '+
    'Do not initiate upstream work for a disconnected client or a response already finished by middleware. '+
    'Preserve all other requests, including slow clients and fully received request bodies. '+
    'Also give one regression case: the lifecycle flags at your guard (req: complete, destroyed, readableAborted; '+
    'res: destroyed, writableEnded, closed, headersSent; all booleans) and forward, whether that request should reach the '+
    'upstream. The unguarded file must fail your case and your guard must pass it. If the evidence does not support a '+
    'guard of this kind, abstain instead. '+
    (history.length?'An independent verifier rejected earlier candidates: '+JSON.stringify(history)+'. Do not repeat them. ':'')+
    'No tools, no Markdown. Output only JSON, either '+
    '{"line":N,"guard":"...","case":{"req":{...},"res":{...},"forward":B},"rationale":"...","evidence":["..."],"confidence":"high|medium|low"} '+
    'or {"abstain":true,"reason":"..."}.';
}

// One Fixer attempt: a checked change, an abstention, or a throw when the turn failed.
export async function propose(db,attempt,input,live,budget,opts={}){
  if(!live)return {mode:'recorded policy',attempt,...checkProposal(RECORDED_PROPOSAL).change};
  const response=await turn(db,'try'+attempt,fixPrompt(input),budget,opts);
  const checked=checkProposal(response.text);
  if(checked.abstain)return {mode:'abstained',attempt,reason:checked.reason};
  return {mode:'Tirion',attempt,...checked.change};
}

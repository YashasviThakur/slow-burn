// Close the SonarQube loop: read the open findings on a pull request (or main), let Tirion propose
// a replacement for the few lines around each one, put it on a new branch as a draft PR, and let
// the gate decide. Nothing is merged and the proposed code is never executed on this machine.
// Usage: node proof/sonar-loop.js <id> [--pr N] [--open] [--findings file.json]
// Without --open it only proposes. The file is [{path,line,rule,message}].
// With SONAR_TOKEN set the agent sees rule and message; without it only file and line, which
// GitHub's check annotations expose.
import {readFileSync,writeFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {pathToFileURL} from 'node:url';
import {join} from 'node:path';
import {evaluateSpendBudget} from '@future-agi/omega-core';
import {binary} from '../src/binaries.js';
import {store,lock,root,git,plan} from './store.js';
import {turn} from './fix.js';
import {waitForGate,isSonarRun,GATE} from './draft.js';

const repo='YashasviThakur/slow-burn',project='YashasviThakur_slow-burn';
// An agent may never edit what judges its own work: tests, the verifier, the guard grammar,
// the frozen fixtures, the gate code or CI.
const PROTECTED=['proof/sb001.js','proof/night03.js','proof/lifecycle.js','proof/regression.js','proof/grammar.js','proof/draft.js','proof/sonar-loop.js',
  'proof/h3.js','src/checks.js','src/gate.js','src/binaries.js'];
export const editable=path=>/^(proof|src|example)\/[\w-]+\.js$/.test(path)&&!PROTECTED.includes(path);
const BANNED=/\b(import|require|eval|Function|child_process|exec\w*|spawn\w*|fetch|https?|process|writeFile\w*|rm\w*|unlink\w*|globalThis)\b/g;

export async function findings({pr,token=process.env.SONAR_TOKEN,sha,call=api,get=fetch}){
  if(token){
    const where=pr?'&pullRequest='+pr:'&branch=main';
    const response=await get('https://sonarcloud.io/api/issues/search?componentKeys='+project+where+'&resolved=false&ps=50',
      {headers:{Authorization:'Bearer '+token}});
    if(!response.ok)throw Error('SonarQube Cloud answered '+response.status);
    return (await response.json()).issues.filter(i=>i.line).map(i=>({
      path:i.component.slice(i.component.indexOf(':')+1),line:i.line,rule:i.rule,message:i.message}));
  }
  const run=call('/commits/'+sha+'/check-runs').check_runs.find(r=>r.name===GATE&&isSonarRun(r,sha));
  if(!run)return [];
  return call('/check-runs/'+run.id+'/annotations').map(a=>({path:a.path,line:a.start_line,rule:null,message:null}));
}

export function windowOf(text,line,around=3){
  const lines=text.split('\n');
  if(line<1||line>lines.length)throw Error('Finding line is outside the file');
  const start=Math.max(1,line-around),end=Math.min(lines.length,line+around);
  return {start,end,lines:lines.slice(start-1,end)};
}
export function checkReplacement(text,view){
  let p;
  try{p=JSON.parse(text);}catch{throw Error('Proposal must be JSON');}
  if(p?.abstain===true&&typeof p.reason==='string')return {abstain:true,reason:p.reason.slice(0,300)};
  if(!Array.isArray(p?.replace)||p.replace.length>view.lines.length+4||
    !p.replace.every(l=>typeof l==='string'&&l.length<=200&&!/[\r\n]/.test(l)))
    throw Error('Proposal must be {replace:[lines]} no more than four lines longer than the window');
  const count=(lines,word)=>(lines.join('\n').match(BANNED)??[]).filter(w=>w===word).length;
  for(const word of p.replace.join('\n').match(BANNED)??[])
    if(count(p.replace,word)>count(view.lines,word))throw Error('Proposal adds a forbidden capability: '+word);
  if(p.replace.join('\n')===view.lines.join('\n'))throw Error('Proposal changes nothing');
  return {replace:p.replace};
}
export const applyWindow=(text,view,replace)=>{
  const lines=text.split('\n');
  return [...lines.slice(0,view.start-1),...replace,...lines.slice(view.end)].join('\n');
};
const prompt=(finding,view)=>'You are the Fixer resolving one SonarQube finding in '+finding.path+' at line '+finding.line+'. '+
  (finding.message?'Rule '+finding.rule+': '+finding.message+'. ':'Only the location is known. If you cannot tell what is wrong, abstain. ')+
  'These are lines '+view.start+' to '+view.end+':\n'+view.lines.join('\n')+'\n'+
  'Return replacement lines for exactly this range that resolve the finding without changing behaviour. '+
  'Add no imports and no new process, file or network access. No tools, no Markdown. Output only JSON: '+
  '{"replace":["..."]} or {"abstain":true,"reason":"..."}.';

function api(path,body,method){
  return JSON.parse(execFileSync(binary('gh'),['api','repos/'+repo+path,...(body?['--method',method??'POST','--input','-']:[])],
    {input:body?JSON.stringify(body):undefined,encoding:'utf8',timeout:30000}));
}

export async function run(db,{pr=null,open=false,given=null,call=api,get=fetch,token=process.env.SONAR_TOKEN,
  propose=async(label,text,view)=>(await turn(db,label,text,evaluateSpendBudget,{check:t=>checkReplacement(t,view)})).text,
  sha=pr?call('/pulls/'+pr).head.sha:git('rev-parse','HEAD'),read=path=>readFileSync(join(root,path),'utf8'),gate={}}={}){
  // Findings copied from the SonarQube page can stand in for the API when there is no token.
  const all=given??await findings({pr,token,sha,call,get});
  const chosen=all.filter(f=>editable(f.path)).slice(0,plan.maxCalls-1);
  const report={sha,found:all.length,skipped:all.filter(f=>!editable(f.path)).map(f=>f.path+':'+f.line),changes:[]};
  const files={};
  // Bottom-up, so an earlier replacement cannot shift the lines of a later finding.
  chosen.sort((a,b)=>a.path.localeCompare(b.path)||b.line-a.line);
  let lowest={};
  for(const [i,finding] of chosen.entries()){
    const text=files[finding.path]??read(finding.path).replaceAll('\r\n','\n');
    const view=windowOf(text,finding.line);
    const entry={...finding,label:'try'+(i+1)};
    report.changes.push(entry);
    if(view.end>=(lowest[finding.path]??Infinity)){entry.outcome='overlaps an earlier change';continue;}
    try{
      const checked=checkReplacement(await propose(entry.label,prompt(finding,view),view),view);
      if(checked.abstain){entry.outcome='abstained: '+checked.reason;continue;}
      files[finding.path]=applyWindow(text,view,checked.replace);
      lowest[finding.path]=view.start;
      Object.assign(entry,{outcome:'proposed',before:view.lines,after:checked.replace});
    }catch(error){entry.outcome='unusable: '+String(error.message).slice(0,160);}
  }
  db.save('sonar-loop.json',report);
  if(!open||!Object.keys(files).length)return report;
  const head='sonar-fix-'+db.id+'-'+sha.slice(0,8);
  const parent=call('/git/commits/'+sha);
  const tree=call('/git/trees',{base_tree:parent.tree.sha,
    tree:Object.entries(files).map(([path,content])=>({path,mode:'100644',type:'blob',content}))});
  const commit=call('/git/commits',{message:'Resolve SonarQube findings (agent proposal)',tree:tree.sha,parents:[sha]});
  call('/git/refs',{ref:'refs/heads/'+head,sha:commit.sha});
  const base=pr?call('/pulls/'+pr).head.ref:'main';
  const draft=call('/pulls',{base,head,draft:true,title:'Agent fix for SonarQube findings',
    body:'Tirion proposal for '+Object.keys(files).join(', ')+'. Not executed locally; CI and the gate decide. Never auto-merged.'});
  report.pull={url:draft.html_url,number:draft.number,gate:await waitForGate(call,commit.sha,gate)};
  db.save('sonar-loop.json',report);
  return report;
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const args=process.argv.slice(2);
  const id=args[0]??'sonar-'+Date.now();
  const db={...store(id),id};
  process.on('exit',lock(db));
  const report=await run(db,{pr:args.includes('--pr')?Number(args[args.indexOf('--pr')+1]):null,open:args.includes('--open'),
    given:args.includes('--findings')?JSON.parse(readFileSync(args[args.indexOf('--findings')+1],'utf8')):null});
  console.log(JSON.stringify(report,null,2));
}

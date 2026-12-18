import {execFileSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {binary} from '../src/binaries.js';
import {patch} from './fix.js';
import {git,hash} from './store.js';
import {render} from './report.js';
import {scan} from './scout.js';

// The guard a target file already has before its dispatch, if Scout's semantic check accepts it
// (any equivalent guard that passes the lifecycle regression). Comments are not compared.
export function existingGuard(source){
  const lines=source.replaceAll('\r\n','\n').split('\n');
  const at=lines.findIndex(l=>/proxy\.web\(/.test(l));
  if(at<1||scan(source).length)return null;
  const guard=lines.slice(0,at).reverse().find(l=>l.trim()&&!l.trim().startsWith('//'));
  return guard&&/^\s*if \(.*\) return;\s*$/.test(guard)?guard.trim():null;
}

const repo='YashasviThakur/slow-burn';
export const GATE='SonarCloud Code Analysis';
// Any GitHub App can publish a check run with this name. Only SonarQube Cloud's own app counts,
// and only for this project (src/checks.js applies the same rule to main).
export const SONAR_APP={id:12526,slug:'sonarqubecloud'};
const PROJECT='YashasviThakur_slow-burn';
export function isSonarRun(run,sha){
  if(run.name!==GATE||run.head_sha!==sha||run.app?.id!==SONAR_APP.id||run.app?.slug!==SONAR_APP.slug)return false;
  try{
    const url=new URL(run.details_url??'');
    return url.origin==='https://sonarcloud.io'&&url.searchParams.get('id')===PROJECT;
  }catch{return false;}
}
export function api(path,body){
  const response=execFileSync(binary('gh'),['api','repos/'+repo+path,...(body?['--method','POST','--input','-']:[])],
    {input:body?JSON.stringify(body):undefined,encoding:'utf8',timeout:30000});
  return JSON.parse(response);
}
// GitHub only lets a draft become ready through its GraphQL mutation, which `gh pr ready` wraps.
function markReady(number){
  execFileSync(binary('gh'),['pr','ready',String(number),'--repo',repo],{encoding:'utf8',timeout:30000});
}
const pause=ms=>new Promise(done=>setTimeout(done,ms));

// Wait for SonarQube Cloud to analyse the draft's own head commit. A missing, unfinished
// or failed check never counts as a pass. Re-analysis creates a new check run for the
// same commit, so the latest matching run decides, never a stale one. Transient gh/API
// errors are retried until the deadline instead of aborting the wait.
const runTime=run=>Date.parse(run.completed_at??run.started_at??run.created_at??'')||0;
async function checkRuns(call,sha){
  const all=[];
  for(let page=1;;page++){
    const data=call('/commits/'+sha+'/check-runs?check_name='+encodeURIComponent(GATE)+
      '&app_id='+SONAR_APP.id+'&per_page=100&page='+page);
    const runs=data.check_runs??[];
    all.push(...runs);
    if(runs.length<100||all.length>=(data.total_count??all.length))return all;
  }
}
export async function waitForGate(call,sha,{tries=45,every=20000,wait=pause}={}){
  let lastError=null;
  for(let attempt=1;attempt<=tries;attempt++){
    try{
      const runs=(await checkRuns(call,sha)).filter(item=>isSonarRun(item,sha));
      runs.sort((a,b)=>runTime(a)-runTime(b)||(a.id??0)-(b.id??0));
      const run=runs.at(-1);
      if(run?.status==='completed')
        return {status:run.conclusion==='success'?'passed':'failed',conclusion:run.conclusion,
          url:run.html_url??null,sha,checks:attempt,at:new Date().toISOString()};
      lastError=null;
    }catch(error){lastError=error;}
    if(attempt<tries)await wait(every);
  }
  return {status:'pending',conclusion:null,url:null,sha,checks:tries,at:new Date().toISOString(),
    ...(lastError?{error:String(lastError.message??lastError).slice(0,200)}:{})};
}

export async function draft(db,call=api,{ready=markReady,gate={}}={}){
  const meta=db.read('meta.json'),approval=db.read('approval.json');
  if(!meta.live||meta.dirty||approval.status!=='human review'||!approval.candidate||
    db.read('fixer.json').mode!=='Tirion'||meta.revision!==git('rev-parse','HEAD')||git('status','--porcelain')){
    throw Error('Only an unchanged, clean, live and verified run can create a draft');
  }
  const {change,next}=patch(approval.source,approval.line??undefined);
  const file='example/forward.js';
  const current=hash(readFileSync(file,'utf8').replaceAll('\r\n','\n'));
  // Bind the candidate to the approval before any shortcut, so a stale or
  // swapped candidate can never ride on an "already applied" receipt.
  if(change.candidate!==approval.candidate || hash(readFileSync(db.file('candidate.js')))!==change.candidate)
    throw Error('Candidate mismatch');
  if(current===change.candidate){
    // The same guard was already reviewed and merged. Nothing new to propose.
    const receipt={url:null,number:null,state:'already applied',head:null};
    db.save('pull.json',receipt);
    render(db);
    return receipt;
  }
  // The example may already carry a reviewed guard from an earlier run's merged draft. Then a
  // new verified candidate has nothing to change there: say so instead of failing.
  const guard=current!==change.original?existingGuard(readFileSync(file,'utf8')):null;
  if(guard){
    const receipt={url:null,number:null,state:'already guarded',head:null,existing:guard,candidateGuard:change.source};
    db.save('pull.json',receipt);
    render(db);
    return receipt;
  }
  if(current!==change.original)throw Error('Candidate mismatch');
  // Drafts only ever go to this project, public or private, never to the upstream library.
  if(call('').full_name!==repo)throw Error('Drafts may only be opened on '+repo);
  const head='repair-'+approval.candidate.slice(0,16);
  const base='main';
  const existing=call('/pulls?state=all&head=YashasviThakur:'+head+'&base='+base);
  let pr=existing[0];
  if(pr){
    // An existing PR is only reused after verifying it is the live draft for
    // this candidate: open (or merged), right head and base branches. A closed
    // unmerged PR is never reported as the current draft.
    if(pr.head?.ref!==head||pr.base?.ref!==base)
      throw Error('Existing PR #'+pr.number+' does not match the candidate branch');
    if(pr.state!=='open'&&!pr.merged_at)
      throw Error('Existing PR #'+pr.number+' is closed without merging; investigate before reusing the run');
    if(pr.state==='open'&&typeof pr.draft!=='boolean')
      throw Error('Existing PR #'+pr.number+' has no draft state to verify');
  }
  if(!pr){
    if(call('/git/ref/heads/'+base).object.sha!==meta.revision)throw Error('Remote base has moved');
    const refs=call('/git/matching-refs/heads/'+head);
    const ref='refs/heads/'+head;
    if(!refs.some(item=>item.ref===ref)){
      const parent=call('/git/commits/'+meta.revision);
      const tree=call('/git/trees',{base_tree:parent.tree.sha,
        tree:[{path:file,mode:'100644',type:'blob',content:next}]});
      const commit=call('/git/commits',{message:'Skip dispatch for a closed proxy response',
        tree:tree.sha,parents:[meta.revision]});
      call('/git/refs',{ref,sha:commit.sha});
    }
    pr=call('/pulls',{base,head,draft:true,title:'Guard the example proxy against closed responses',
      body:'Tirion candidate for the local example only. One added line. Same regression failed before and passed after. '+
      'Run '+meta.id+' ('+meta.profile+'). See the control, queue and latency evidence before merging. No upstream changes.'});
  }
  if(pr.state==='open'){
    // New or existing, the remote branch must contain exactly the approved
    // one-line candidate before any receipt is issued for it.
    const diff=call('/compare/'+meta.revision+'...'+head);
    const data=call('/contents/'+file+'?ref='+head);
    if(diff.files?.length!==1||diff.files[0].filename!==file||diff.files[0].additions!==1||
      diff.files[0].deletions!==0||hash(Buffer.from(data.content,'base64'))!==change.candidate)
      throw Error('Remote diff failed review');
    const refSha=call('/git/ref/heads/'+head).object.sha;
    if(pr.head?.sha&&pr.head.sha!==refSha)
      throw Error('Existing PR head does not match the candidate branch');
  }
  return handOff(db,call,pr,head,{ready,gate});
}

// After the draft exists: wait for the gate on its head commit, then mark it ready only on a pass.
export async function handOff(db,call,pr,head,{ready=markReady,gate={},render:show=render}={}){
  if(pr.state!=='open'){
    const receipt={url:pr.html_url,number:pr.number,state:pr.merged_at?'merged':pr.state,head,gate:null};
    db.save('pull.json',receipt);
    show(db);
    return receipt;
  }
  const sha=pr.head?.sha??call('/git/ref/heads/'+head).object.sha;
  db.event('gate','waiting for '+GATE+' on '+sha.slice(0,12));
  const result=await waitForGate(call,sha,gate);
  db.event('gate',result.status);
  let state=pr.draft===false?'ready for review':'draft';
  let readyError=null;
  if(result.status==='passed'&&pr.draft!==false){
    try{ready(pr.number);state='ready for review';}
    catch(error){
      // The gate passed but marking ready failed: record that honestly in the
      // receipt instead of losing the result or claiming it is ready.
      readyError=String(error.message??error).slice(0,200);
      db.event('gate','marking ready failed: '+readyError);
    }
  }
  // Slow Burn never merges. A passing gate only hands the one-line change to a person.
  const receipt={url:pr.html_url,number:pr.number,state,head,gate:result,
    ...(readyError?{error:'Gate passed but marking the draft ready failed: '+readyError}:{})};
  db.save('pull.json',receipt);
  show(db);
  return receipt;
}

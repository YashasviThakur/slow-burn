import {execFileSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {binary} from '../src/binaries.js';
import {patch} from './fix.js';
import {git,hash} from './store.js';
import {render} from './report.js';

const repo='YashasviThakur/slow-burn';
export const GATE='SonarCloud Code Analysis';
function api(path,body){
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
// or failed check never counts as a pass: the draft stays a draft and the report says hold.
export async function waitForGate(call,sha,{tries=45,every=20000,wait=pause}={}){
  for(let attempt=1;attempt<=tries;attempt++){
    const runs=call('/commits/'+sha+'/check-runs?check_name='+encodeURIComponent(GATE)).check_runs??[];
    const run=runs.find(item=>item.name===GATE&&item.head_sha===sha);
    if(run?.status==='completed')
      return {status:run.conclusion==='success'?'passed':'failed',conclusion:run.conclusion,
        url:run.html_url??null,sha,checks:attempt,at:new Date().toISOString()};
    if(attempt<tries)await wait(every);
  }
  return {status:'pending',conclusion:null,url:null,sha,checks:tries,at:new Date().toISOString()};
}

export async function draft(db,call=api,{ready=markReady,gate={}}={}){
  const meta=db.read('meta.json'),approval=db.read('approval.json');
  if(!meta.live||meta.dirty||approval.status!=='human review'||!approval.candidate||
    db.read('fixer.json').mode!=='Tirion'||meta.revision!==git('rev-parse','HEAD')||git('status','--porcelain')){
    throw Error('Only an unchanged, clean, live and verified run can create a draft');
  }
  const {change,next}=patch(approval.source);
  const file='example/forward.js';
  const current=hash(readFileSync(file,'utf8').replaceAll('\r\n','\n'));
  if(current===change.candidate){
    // The same guard was already reviewed and merged. Nothing new to propose.
    const receipt={url:null,number:null,state:'already applied',head:null};
    db.save('pull.json',receipt);
    render(db);
    return receipt;
  }
  if(current!==change.original ||
    change.candidate!==approval.candidate || hash(readFileSync(db.file('candidate.js')))!==change.candidate)
    throw Error('Candidate mismatch');
  // Drafts only ever go to this project, public or private, never to the upstream library.
  if(call('').full_name!==repo)throw Error('Drafts may only be opened on '+repo);
  const head='repair-'+approval.candidate.slice(0,16);
  const base='main';
  const existing=call('/pulls?state=all&head=YashasviThakur:'+head+'&base='+base);
  let pr=existing[0];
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
    const diff=call('/compare/'+meta.revision+'...'+head);
    const data=call('/contents/'+file+'?ref='+head);
    if(diff.files?.length!==1||diff.files[0].filename!==file||diff.files[0].additions!==1||
      diff.files[0].deletions!==0||hash(Buffer.from(data.content,'base64'))!==change.candidate)
      throw Error('Remote diff failed review');
    pr=call('/pulls',{base,head,draft:true,title:'Guard the example proxy against closed responses',
      body:'Tirion candidate for the local example only. One added line. Same regression failed before and passed after. '+
      'Run '+meta.id+' ('+meta.profile+'). See the control, queue and latency evidence before merging. No upstream changes.'});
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
  if(result.status==='passed'&&pr.draft!==false){
    ready(pr.number);
    state='ready for review';
  }
  // Slow Burn never merges. A passing gate only hands the one-line change to a person.
  const receipt={url:pr.html_url,number:pr.number,state,head,gate:result};
  db.save('pull.json',receipt);
  show(db);
  return receipt;
}

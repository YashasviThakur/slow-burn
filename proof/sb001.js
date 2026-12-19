import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {setTimeout as pause} from 'node:timers/promises';
import {evaluateSpendBudget} from '@future-agi/omega-core';
import {api,existingGuard,waitForGate} from './draft.js';
import {store,lock,git,root,hash} from './store.js';
import {propose,patch} from './fix.js';
import {openCrew,verifier} from './crew.js';
import {SB001_MESSAGE} from './sonar.js';

const base='stretch/sb001-night03',file='example/forward.js',fixture='fixtures/forward.js';
const digest=value=>hash(JSON.stringify(value));
const read=path=>readFileSync(join(root,path),'utf8').replaceAll('\r\n','\n');

export async function search(project,token,get=fetch){
  if(!token)throw Error('SONAR_TOKEN missing');
  const issues=[],pages=[];
  for(let p=1;p<=100;p++){
    const params=new URLSearchParams({componentKeys:project,branch:'main',resolved:'false',ps:'100',p});
    const response=await get('https://sonarcloud.io/api/issues/search?'+params,{
      headers:{Authorization:'Bearer '+token},redirect:'error',signal:AbortSignal.timeout(30000)});
    if(!response.ok)throw Error('SonarCloud HTTP '+response.status);
    const data=await response.json();
    pages.push(digest(data));
    issues.push(...data.issues);
    const total=data.paging?.total??data.total;
    if(Number.isInteger(total)&&issues.length>=total)return {issues,pages};
    if(!data.issues.length)break;
  }
  throw Error('Incomplete SonarCloud response');
}

export function select(issues,project,seen){
  const unique=new Map(issues.map(issue=>[issue.key,issue]));
  return [...unique.values()].filter(i=>i.key&&i.component===project+':'+fixture&&i.line===3&&
    ['external_slow-burn:SB001','slow-burn:SB001'].includes(i.rule)&&i.message===SB001_MESSAGE)
    .map(({key,rule,line,creationDate})=>({key,rule,line,creationDate}))
    .filter(i=>!seen.includes(i.key));
}

export async function publish(call,sha,head,next,gate={}){
  const ref='refs/heads/'+head;
  const current=()=>call('/git/ref/heads/'+base).object.sha;
  if(current()!==sha)throw Error('Stretch base moved');
  let revision=call('/git/matching-refs/heads/'+head).find(r=>r.ref===ref)?.object.sha;
  if(!revision){
    const parent=call('/git/commits/'+sha);
    const tree=call('/git/trees',{base_tree:parent.tree.sha,
      tree:[{path:file,mode:'100644',type:'blob',content:next}]});
    revision=call('/git/commits',{message:'Guard example dispatch after SB001',tree:tree.sha,parents:[sha]}).sha;
    call('/git/refs',{ref,sha:revision});
  }
  const diff=call('/compare/'+sha+'...'+revision);
  const blob=call('/contents/'+file+'?ref='+revision);
  if(diff.status!=='ahead'||diff.ahead_by!==1||diff.files?.length!==1||diff.files[0].filename!==file||
    diff.files[0].additions!==1||diff.files[0].deletions!==0||hash(Buffer.from(blob.content,'base64'))!==hash(next))
    throw Error('Unexpected remote diff');
  const prior=call('/pulls?state=all&base='+base+'&head=YashasviThakur:'+head);
  const pr=prior[0]??call('/pulls',{base,head,draft:true,title:'SB001 guard for local example',
    body:'Tirion proposed a checked guard. Frozen fixture untouched. Dost reviews evidence. Human merge only.'});
  const matches=p=>p.draft&&p.state==='open'&&p.head.sha===revision&&p.base.sha===sha;
  if(!matches(pr))throw Error('Draft changed');
  const result=await waitForGate(call,revision,gate);
  if(!matches(call('/pulls/'+pr.number)))throw Error('Draft moved during analysis');
  return {url:pr.html_url,revision,gate:result};
}

async function repair(issue,sha,project){
  const id='sb001-'+digest({issue,sha,project}).slice(0,24);
  const db=store(id);
  const proposal=await propose(db,1,{flagged:[issue.line],detective:{hypothesis:SB001_MESSAGE,
    supporting:[issue.rule]},evidence:{original:{sonar:issue}}},true,evaluateSpendBudget);
  if(!proposal.source)return {id,status:proposal.mode};
  const {next,change}=patch(proposal.source,proposal.line);
  db.save('staged.json',proposal);
  db.save('candidate.js',next);
  const crew=await openCrew(db);
  try{
    const checked=await verifier(crew,db,id);
    db.save('verification.json',checked.report);
    if(!checked.passed||!checked.report?.passed)return {id,status:'rejected'};
  }finally{await crew.close();}
  if(existingGuard(read(file)))return {id,status:'already guarded',candidate:change.candidate};
  if(hash(read(file))!==change.original)throw Error('Example diverged from fixture');
  const draft=await publish(api,sha,id,next);
  return {id,status:draft.gate.status,candidate:change.candidate,draft};
}

export async function poll(db,project,token,sha,{get,fix=repair}={}){
  const {issues,pages}=await search(project,token,get);
  const state='seen-'+hash(project)+'.json';
  const seen=db.has(state)?db.read(state):[];
  const fresh=select(issues,project,seen);
  const report={at:new Date().toISOString(),project,branch:'main',base,sha,pages,total:issues.length,
    fresh,results:[],mode:'SonarCloud',merge:false};
  const name='poll-'+Date.now()+'.json';
  const save=()=>db.save(name,{...report,sha256:digest(report)});
  save();
  for(const issue of fresh){
    const result=await fix(issue,sha,project);
    report.results.push(result);
    save();
    if(result.status!=='pending'){
      seen.push(issue.key);
      db.save(state,seen);
    }
  }
  db.event('sb001',name+' new='+fresh.length+' sha256='+digest(report));
  return report;
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const token=process.env.SONAR_TOKEN;
  delete process.env.SONAR_TOKEN;
  if(!token)throw Error('SONAR_TOKEN missing');
  const db=store('sb001-polls');
  process.on('exit',lock(db));
  const project=process.env.SONAR_CI_PROJECT||'YashasviThakur_slow-burn';
  do{
    const sha=git('rev-parse','HEAD');
    if(git('branch','--show-current')!==base||git('status','--porcelain')||api('/git/ref/heads/'+base).object.sha!==sha)
      throw Error('Need clean, pushed stretch HEAD');
    const report=await poll(db,project,token,sha);
    if(report.results.some(r=>['failed','rejected','pending'].includes(r.status)))process.exitCode=1;
    if(!process.argv.includes('--watch'))break;
    await pause(300000);
  }while(true);
}

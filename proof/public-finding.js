// Read-only public Sonar evidence and an offline, independently verified proposal.
import {mkdirSync,readFileSync,lstatSync} from 'node:fs';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {store,root,git,hash} from './store.js';
import {select} from './sb001.js';
import {SB001_MESSAGE} from './sonar.js';
import {fixPrompt,checkProposal,patch} from './fix.js';
import {existingGuard} from './draft.js';
import {openCrew,verifier} from './crew.js';

export const PROJECT='yashasvithakur_slow-burn-ci';
const BRANCH='master';
const source=()=>readFileSync(join(root,'fixtures/forward.js'),'utf8').replaceAll('\r\n','\n');
const example=()=>readFileSync(join(root,'example/forward.js'),'utf8').replaceAll('\r\n','\n');
const safe=name=>/^[a-z0-9_-]{1,50}$/i.test(name);
const filename=name=>/^[a-z0-9][a-z0-9_.-]{0,99}$/i.test(name)&&name!=='.'&&name!=='..';

export async function searchPublic(get=fetch){
  const pages=[],issues=[];
  let total;
  for(let p=1;p<=100;p++){
    const query=new URLSearchParams({componentKeys:PROJECT,branch:BRANCH,resolved:'false',ps:'100',p:String(p)});
    const response=await get('https://sonarcloud.io/api/issues/search?'+query,
      {redirect:'error',signal:AbortSignal.timeout(30000)});
    if(!response.ok)throw Error('SonarCloud HTTP '+response.status);
    const raw=await response.text(), data=JSON.parse(raw);
    const paging=data.paging;
    if(!Array.isArray(data.issues)||!paging||!Number.isInteger(paging.total)||paging.total<0||
      paging.pageIndex!==p||paging.pageSize!==100||(total!==undefined&&total!==paging.total))
      throw Error('Invalid or changing SonarCloud page');
    total=paging.total;
    const expected=Math.min(100,total-issues.length);
    if(expected<0||data.issues.length!==expected)throw Error('Incomplete SonarCloud page');
    pages.push(raw); issues.push(...data.issues);
    if(issues.length===total){
      if(new Set(issues.map(i=>i.key)).size!==issues.length||issues.some(i=>!i.key))
        throw Error('Duplicate or missing issue key');
      return {pages,issues};
    }
  }
  throw Error('Incomplete SonarCloud response');
}

export function renderPrompt(issues,fixture=source(),exampleSource=example()){
  const selected=select(issues,PROJECT,[]);
  if(selected.length!==1)throw Error('Expected exactly one SB001 finding');
  const {creationDate,...issue}=selected[0];
  const guard=existingGuard(exampleSource);
  const observation=guard==='if (res.destroyed || res.writableEnded) return;'
    ?'The current example checks res.destroyed and res.writableEnded but omits res.closed. Independently evaluate res.closed for a response closed without being destroyed or ended.'
    :guard?'The current example has the verified guard '+JSON.stringify(guard)+'. Independently evaluate the fixture without assuming any condition is missing from the example.'
      :'No verified guard was identified in the current example. Independently evaluate the fixture without assuming any condition is missing from the example.';
  return fixPrompt({source:fixture,flagged:[3],detective:{hypothesis:SB001_MESSAGE,
    supporting:[issue.rule,observation]},
    evidence:{original:{sonar:issue}}});
}

function checkedId(id){if(!safe(id??''))throw Error('Invalid run ID');}
function head(){return {revision:git('rev-parse','HEAD'),branch:git('branch','--show-current')};}
function checkRuns(){
  const info=lstatSync(join(root,'runs'));
  if(!info.isDirectory()||info.isSymbolicLink())throw Error('Invalid runs directory');
}
function runDir(id){
  checkedId(id);
  checkRuns();
  const dir=join(root,'runs',id);
  if(!lstatSync(dir).isDirectory()||lstatSync(dir).isSymbolicLink())throw Error('Invalid run directory');
  return store(id);
}
function regular(db,name){
  if(!filename(name)||!lstatSync(db.file(name)).isFile()||lstatSync(db.file(name)).isSymbolicLink())
    throw Error('Invalid file');
  return readFileSync(db.file(name),'utf8');
}

function checkBranch(raw,revision){
  const branches=JSON.parse(raw).branches;
  if(!Array.isArray(branches))throw Error('Invalid SonarCloud branches');
  const main=branches.filter(branch=>branch.isMain===true);
  if(main.length!==1||main[0].name!==BRANCH||main[0].commit?.sha!==revision)
    throw Error('SonarCloud main branch or revision mismatch');
}

async function branchSnapshot(get,revision){
  const query=new URLSearchParams({project:PROJECT});
  const response=await get('https://sonarcloud.io/api/project_branches/list?'+query,
    {redirect:'error',signal:AbortSignal.timeout(30000)});
  if(!response.ok)throw Error('SonarCloud HTTP '+response.status);
  const raw=await response.text();
  checkBranch(raw,revision);
  return raw;
}

export async function poll(id,get=fetch){
  checkedId(id);
  const start=head();
  mkdirSync(join(root,'runs'),{recursive:true});
  checkRuns();
  mkdirSync(join(root,'runs',id)); // Exclusive: never reuse an evidence store.
  const db=store(id);
  const before=await branchSnapshot(get,start.revision);
  const {pages,issues}=await searchPublic(get);
  const after=await branchSnapshot(get,start.revision);
  if(JSON.stringify(head())!==JSON.stringify(start))throw Error('HEAD changed during poll');
  db.save('branch-before.json',before);
  db.save('branch-after.json',after);
  pages.forEach((raw,i)=>db.save('page-'+(i+1)+'.json',raw));
  const meta={project:PROJECT,sonarBranch:BRANCH,...start,fixtureHash:hash(source()),
    branches:[hash(before),hash(after)],pages:pages.map(hash)};
  db.save('poll.json',meta);
  const prompt=renderPrompt(issues);
  db.save('prompt.txt',prompt);
  if(existingGuard(example()))console.log('Draft ineligible: example already guarded; no issue resolution claimed.');
  return {id,meta};
}

function checkRun(meta){
  if(meta.project!==PROJECT||meta.sonarBranch!==BRANCH||!Array.isArray(meta.pages)||!meta.pages.length||
    !Array.isArray(meta.branches)||meta.branches.length!==2||
    JSON.stringify(head())!==JSON.stringify({revision:meta.revision,branch:meta.branch})||hash(source())!==meta.fixtureHash)
    throw Error('Run or HEAD changed');
}

function checkBranches(db,meta){
  for(const [i,name] of ['branch-before.json','branch-after.json'].entries()){
    const raw=regular(db,name);
    if(hash(raw)!==meta.branches[i])throw Error('Branch hash mismatch');
    checkBranch(raw,meta.revision);
  }
}

function savedIssues(db,meta){
  const issues=[];
  let total;
  for(const [i,digest] of meta.pages.entries()){
    const raw=regular(db,'page-'+(i+1)+'.json');
    if(hash(raw)!==digest)throw Error('Page hash mismatch');
    const page=JSON.parse(raw);
    if(i===0)total=page.paging?.total;
    if(!Array.isArray(page.issues)||page.paging?.pageIndex!==i+1||page.paging?.pageSize!==100||
      !Number.isInteger(page.paging?.total)||page.paging.total<0||page.paging.total!==total||
      page.issues.length!==Math.min(100,page.paging.total-i*100))throw Error('Incomplete saved pages');
    issues.push(...page.issues);
  }
  if(issues.length!==total||new Set(issues.map(i=>i.key)).size!==issues.length||issues.some(i=>!i.key))
    throw Error('Incomplete saved pages');
  return issues;
}

export async function verify(id,name){
  const db=runDir(id);
  if(existingGuard(example()))console.log('Draft ineligible: example already guarded; no issue resolution claimed.');
  if(!filename(name)||['prompt.txt','poll.json','staged.json','candidate.js','verification.json',
    'branch-before.json','branch-after.json'].includes(name)||/^page-\d+\.json$/i.test(name))
    throw Error('Invalid proposal filename');
  const meta=JSON.parse(regular(db,'poll.json'));
  checkRun(meta);
  checkBranches(db,meta);
  if(regular(db,'prompt.txt')!==renderPrompt(savedIssues(db,meta)))throw Error('Prompt mismatch');
  const checked=checkProposal(regular(db,name));
  if(checked.abstain)throw Error('Proposal abstained');
  const candidate=patch(checked.change.source,checked.change.line);
  if(candidate.next!==checked.next)throw Error('Candidate mismatch');
  db.save('staged.json',{mode:'manual input',attempt:1,...checked.change});
  db.save('candidate.js',candidate.next);
  const crew=await openCrew(db);
  let result;
  try{result=await verifier(crew,db,id); db.save('verification.json',result.report);}
  finally{await crew.close();}
  if(JSON.stringify(head())!==JSON.stringify({revision:meta.revision,branch:meta.branch}))throw Error('HEAD changed during verification');
  if(!result.passed||!result.report?.passed)throw Error('Verification rejected');
  return result;
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const args=process.argv.slice(2);
  if(args[0]==='verify'&&args.length===3)await verify(args[1],args[2]);
  else if(args.length===1&&args[0]!=='verify')console.log(await poll(args[0]));
  else throw Error('Usage: node proof/public-finding.js <id> | verify <id> <filename>');
}

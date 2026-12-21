import test from 'node:test';
import assert from 'node:assert/strict';
import {searchPublic,renderPrompt,poll,verify,PROJECT} from '../proof/public-finding.js';
import {readFileSync,writeFileSync,rmSync,lstatSync} from 'node:fs';
import {randomUUID} from 'node:crypto';
import {join} from 'node:path';
import {root,git,hash} from '../proof/store.js';
import {SB001_MESSAGE} from '../proof/sonar.js';
import {fixPrompt} from '../proof/fix.js';

const issue={key:'one',rule:'external_slow-burn:SB001',component:PROJECT+':fixtures/forward.js',
  line:3,message:SB001_MESSAGE,creationDate:'private-date'};
const page=(issues,total=issues.length,index=1)=>JSON.stringify({paging:{pageIndex:index,pageSize:100,total},issues});
const response=raw=>({ok:true,text:async()=>raw});

test('public search uses the pinned branch without credentials and preserves raw pages',async()=>{
  const raw=page([issue]);
  const result=await searchPublic(async(url,options)=>{
    const u=new URL(url);
    assert.equal(u.searchParams.get('componentKeys'),PROJECT);
    assert.equal(u.searchParams.get('branch'),'master');
    assert.equal(options.headers,undefined);
    return response(raw);
  });
  assert.deepEqual(result.pages,[raw]);
  assert.deepEqual(result.issues,[issue]);
});

test('search rejects partial, changing and duplicate pages',async()=>{
  await assert.rejects(searchPublic(async()=>response(page([issue],2))),/Incomplete/);
  const first=Array.from({length:100},(_,i)=>({...issue,key:String(i)}));
  let n=0;
  await assert.rejects(searchPublic(async()=>response(++n===1?page(first,101):page([issue],102,2))),/changing/);
  n=0;
  await assert.rejects(searchPublic(async()=>response(++n===1?page(first,101):page([first[0]],101,2))),/Duplicate/);
});

test('poll brackets issue search with validated public branch snapshots and verify checks them',async()=>{
  const id='public-test-'+randomUUID(),dir=join(root,'runs',id);
  assert.throws(()=>lstatSync(dir),{code:'ENOENT'});
  let created=false;
  const revision=git('rev-parse','HEAD');
  const branch=JSON.stringify({branches:[{name:'master',isMain:true,commit:{sha:revision}}]});
  const calls=[];
  try{
    await poll(id,async url=>{
      created=true;
      const u=new URL(url);
      calls.push(u.pathname);
      if(u.pathname.endsWith('/project_branches/list')){
        assert.equal(u.searchParams.get('project'),PROJECT);
        return response(branch);
      }
      assert.equal(u.searchParams.get('branch'),'master');
      return response(page([issue]));
    });
    assert.deepEqual(calls,['/api/project_branches/list','/api/issues/search','/api/project_branches/list']);
    assert.equal(readFileSync(join(dir,'branch-before.json'),'utf8'),branch);
    assert.equal(readFileSync(join(dir,'branch-after.json'),'utf8'),branch);
    const meta=JSON.parse(readFileSync(join(dir,'poll.json'),'utf8'));
    assert.deepEqual(meta.branches,[hash(branch),hash(branch)]);
    const proposal={guard:'if (res.destroyed || res.writableEnded || res.closed) return;',
      case:{req:{complete:true,destroyed:true,readableAborted:true},res:{destroyed:false,writableEnded:false,closed:true,headersSent:false},forward:false}};
    writeFileSync(join(dir,'proposal.json'),JSON.stringify(proposal));
    assert.equal((await verify(id,'proposal.json')).passed,true);
    writeFileSync(join(dir,'branch-after.json'),'{}');
    await assert.rejects(verify(id,'proposal.json'),/Branch hash mismatch/);
    const invalid=JSON.stringify({branches:[{name:'master',isMain:true,commit:{sha:'wrong'}}]});
    writeFileSync(join(dir,'branch-after.json'),invalid);
    meta.branches[1]=hash(invalid);
    writeFileSync(join(dir,'poll.json'),JSON.stringify(meta));
    await assert.rejects(verify(id,'proposal.json'),/branch or revision mismatch/);
    await assert.rejects(verify(id,'branch-before.json'),/Invalid proposal filename/);
  }finally{if(created)rmSync(dir,{recursive:true,force:true});}
});

test('poll rejects a mismatched main branch on either side of search',async()=>{
  const revision=git('rev-parse','HEAD');
  const good=JSON.stringify({branches:[{name:'master',isMain:true,commit:{sha:revision}}]});
  const bad=JSON.stringify({branches:[{name:'main',isMain:true,commit:{sha:revision}}]});
  for(const failAt of [1,2]){
    const id='public-bad-'+randomUUID(),dir=join(root,'runs',id);
    assert.throws(()=>lstatSync(dir),{code:'ENOENT'});
    let branches=0,created=false;
    try{
      await assert.rejects(poll(id,async url=>{
        created=true;
        if(new URL(url).pathname.endsWith('/project_branches/list'))return response(++branches===failAt?bad:good);
        return response(page([issue]));
      }),/branch or revision mismatch/);
    }finally{if(created)rmSync(dir,{recursive:true,force:true});}
  }
});

test('prompt is the exact fixPrompt for one exact finding with dates removed',()=>{
  const fixture='fixture';
  const selected={key:'one',rule:issue.rule,line:3};
  const expected=fixPrompt({source:fixture,flagged:[3],detective:{hypothesis:SB001_MESSAGE,
    supporting:[issue.rule,'The current example checks res.destroyed and res.writableEnded but omits res.closed. Independently evaluate res.closed for a response closed without being destroyed or ended.']},
    evidence:{original:{sonar:selected}}});
  const legacy='export function forward(proxy, req, res, options) {\n  if (res.destroyed || res.writableEnded) return;\n  return proxy.web(req, res, options);\n}\n';
  assert.equal(renderPrompt([issue],fixture,legacy),expected);
  assert.doesNotMatch(expected,/private-date/);
  assert.throws(()=>renderPrompt([{...issue,message:'different'}],fixture),/exactly one/);
  assert.throws(()=>renderPrompt([issue,{...issue,key:'two'}],fixture),/exactly one/);
  assert.throws(()=>renderPrompt([{...issue,component:'other'}],fixture),/exactly one/);
});

test('prompt reports the verified example guard without asserting a missing condition',()=>{
  const example=readFileSync(join(root,'example/forward.js'),'utf8');
  const extended=example.replace(/if \(res\.destroyed \|\| res\.writableEnded(?: \|\| res\.closed)?\) return;/,
    'if (res.destroyed || res.writableEnded || res.closed) return;');
  const prompt=renderPrompt([issue],'fixture',extended);
  assert.ok(prompt.includes('\\"if (res.destroyed || res.writableEnded || res.closed) return;\\"'));
  assert.match(prompt,/Independently evaluate the fixture/);
  assert.doesNotMatch(prompt,/omits res\.closed/);
  const unguarded=renderPrompt([issue],'fixture','export function forward(proxy, req, res, options) {\n  return proxy.web(req, res, options);\n}\n');
  assert.match(unguarded,/No verified guard was identified/);
  assert.doesNotMatch(unguarded,/omits res\.closed/);
});
